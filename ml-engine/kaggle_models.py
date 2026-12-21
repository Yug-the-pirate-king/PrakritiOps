"""Optional adapter for Shreya's Kaggle-trained XGBoost heatwave model.

Expects `heatwave.ubj` and `heatwave_meta.joblib` in `ml-engine/artifacts/kaggle/`
(or `ml-engine/artifacts/kaggle/safesos_models/`).

Verified from the saved tree split thresholds of `heatwave.ubj`, the Rajasthan
ERA5 training dataset uses:
  - Temperatures (`TEMP2M`, `TMAX`, `TMIN`, `DEW2M`, `SOILT1`) in **Kelvin** (°C + 273.15)
  - `MSLP` in **Pascals** (hPa * 100)
  - `CLOUD` in **[0, 1]** fraction (percent / 100)
  - `SRAD` in **J/m²** (W/m² * 3600)
  - `EVAP` in ERA5 negative downward convention (meters water equiv.)
  - `SOILM1` in **m³/m³** (same as Open-Meteo)
  - `WIND_U10`, `WIND_V10` in **m/s**
  - `DISTRICT` as a native XGBoost categorical feature
"""

from __future__ import annotations

import logging
import math
import warnings
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import joblib
import numpy as np
import pandas as pd

logger = logging.getLogger(__name__)

KAGGLE_DIR = Path(__file__).resolve().parent / "artifacts" / "kaggle"
_DEFAULT_DISTRICT_CATEGORIES: List[str] = ["Jaipur"]


def _safe_float(value: Any, default: float) -> float:
    """Safely convert a metric value to a finite float, falling back to `default`."""
    if value is None or isinstance(value, bool):
        return default
    try:
        parsed = float(value)
    except (TypeError, ValueError):
        return default
    if not math.isfinite(parsed):
        return default
    return parsed


def _optional_float(value: Any) -> Optional[float]:
    """Convert a value to a finite float, or return None if missing/invalid."""
    if value is None or isinstance(value, bool):
        return None
    try:
        parsed = float(value)
    except (TypeError, ValueError):
        return None
    if not math.isfinite(parsed):
        return None
    return parsed


def _resolve_model_paths(base_dir: Path = KAGGLE_DIR) -> Tuple[Optional[Path], Optional[Path]]:
    """Locate heatwave.ubj and heatwave_meta.joblib in kaggle/ or kaggle/safesos_models/."""
    for candidate in (base_dir, base_dir / "safesos_models"):
        model_path = candidate / "heatwave.ubj"
        meta_path = candidate / "heatwave_meta.joblib"
        if model_path.exists() and meta_path.exists():
            return model_path, meta_path
    return None, None


def _compute_dew_point_c(temp_c: float, humidity_pct: float) -> float:
    """Magnus approximation for dew point (°C) with guards for extreme sensor glitches."""
    t_safe = max(-80.0, min(65.0, temp_c))
    rh = max(1.0, min(100.0, humidity_pct))
    a, b = 17.625, 243.04
    denom = b + t_safe
    if abs(denom) < 1e-6:
        return t_safe
    gamma = math.log(rh / 100.0) + (a * t_safe) / denom
    if abs(a - gamma) < 1e-6:
        return t_safe
    return (b * gamma) / (a - gamma)


def _wind_uv_ms(wind_speed_kmh: float, wind_dir_deg: Optional[float]) -> Tuple[float, float]:
    """Convert wind speed (km/h) and meteorological direction (deg) to (u, v) m/s."""
    speed_ms = max(0.0, wind_speed_kmh / 3.6)
    if wind_dir_deg is None:
        return round(speed_ms * 0.707, 3), round(-speed_ms * 0.707, 3)
    rad = math.radians(wind_dir_deg)
    u = -speed_ms * math.sin(rad)
    v = -speed_ms * math.cos(rad)
    return round(u, 3), round(v, 3)


def _parse_obs_date(observed_at: Any) -> Tuple[int, int, int]:
    """Extract (year, month, day) from datetime, ISO-8601 string, or current UTC date."""
    if isinstance(observed_at, datetime):
        return observed_at.year, observed_at.month, observed_at.day
    if isinstance(observed_at, str) and observed_at.strip():
        try:
            dt = datetime.fromisoformat(observed_at.strip().replace("Z", "+00:00"))
            return dt.year, dt.month, dt.day
        except ValueError:
            pass
    now = datetime.now(timezone.utc)
    return now.year, now.month, now.day


class KaggleHeatwaveAdapter:
    """Safe, optional wrapper around the Kaggle XGBoost `heatwave.ubj` classifier."""

    def __init__(self, model_dir: Path = KAGGLE_DIR) -> None:
        self.model: Optional[Any] = None
        self.meta: Dict[str, Any] = {}
        self.model_path: Optional[Path] = None
        self._load(model_dir)

    @property
    def is_available(self) -> bool:
        return self.model is not None

    def _load(self, model_dir: Path) -> None:
        model_path, meta_path = _resolve_model_paths(model_dir)
        if not model_path or not meta_path:
            return
        try:
            import xgboost as xgb

            with warnings.catch_warnings():
                warnings.simplefilter("ignore")
                loaded_meta = joblib.load(meta_path)
            if not isinstance(loaded_meta, dict):
                logger.warning("Kaggle heatwave metadata is not a dict; skipping.")
                return
            features = loaded_meta.get("features")
            if not isinstance(features, list) or not features:
                logger.warning("Kaggle heatwave metadata missing feature list; skipping.")
                return

            clf = xgb.XGBClassifier()
            clf.load_model(str(model_path))
            self.meta = loaded_meta
            self.model = clf
            self.model_path = model_path
        except Exception as exc:
            logger.warning("Kaggle heatwave model disabled (%s)", exc)
            self.model = None
            self.meta = {}
            self.model_path = None

    def predict_heatwave_prob(
        self,
        metrics: Dict[str, Any],
        latitude: Optional[float] = None,
        longitude: Optional[float] = None,
    ) -> Optional[float]:
        """Return heatwave probability in [0.0, 1.0], or None if model unavailable."""
        model = self.model
        if model is None:
            return None

        feature_cols: List[str] = list(self.meta.get("features") or [])
        if not feature_cols:
            return None

        temp_c = _safe_float(metrics.get("temperature_c"), 30.0)
        humidity_pct = _safe_float(metrics.get("humidity_pct"), 50.0)
        tmax_c = _safe_float(metrics.get("temperature_max_c"), temp_c + 2.5)
        tmin_c = _safe_float(metrics.get("temperature_min_c"), temp_c - 8.5)
        dew_opt = _optional_float(metrics.get("dew_point_c"))
        dew_c = dew_opt if dew_opt is not None else _compute_dew_point_c(temp_c, humidity_pct)
        pressure_hpa = _safe_float(metrics.get("surface_pressure_hpa"), 1010.0)
        cloud_pct = max(0.0, min(100.0, _safe_float(metrics.get("cloud_cover_pct"), 20.0)))
        rain_mm = max(0.0, _safe_float(metrics.get("precipitation_24h_mm"), 0.0))
        soil_m = max(0.0, min(1.0, _safe_float(metrics.get("soil_moisture"), 0.2)))
        soil_temp_opt = _optional_float(metrics.get("soil_temperature_c"))
        soil_temp_c = soil_temp_opt if soil_temp_opt is not None else temp_c + 2.0
        et0_mm = max(0.0, _safe_float(metrics.get("evapotranspiration_mm"), 4.5))
        wind_kmh = max(0.0, _safe_float(metrics.get("wind_speed_kmh"), 10.0))
        wind_dir = _optional_float(metrics.get("wind_direction_deg"))
        wind_u, wind_v = _wind_uv_ms(wind_kmh, wind_dir)

        # Solar radiation: Open-Meteo W/m² -> ERA5 hourly J/m²
        srad_wm2 = _optional_float(metrics.get("shortwave_radiation_wm2"))
        if srad_wm2 is not None:
            srad_jm2 = int(round(max(0.0, srad_wm2) * 3600.0))
        else:
            srad_jm2 = int(round((850.0 * (1.0 - 0.65 * (cloud_pct / 100.0))) * 3600.0))

        year, month, day = _parse_obs_date(metrics.get("observed_at"))
        lat = _safe_float(latitude, 28.63)
        lon = _safe_float(longitude, 77.22)

        row: Dict[str, Any] = {
            "YEAR": int(year),
            "MONTH": int(month),
            "DAY": int(day),
            "WIND_U10": wind_u,
            "WIND_V10": wind_v,
            "MSLP": pressure_hpa * 100.0,
            "BLH": 2200.0 if tmax_c >= 40.0 else 1200.0,
            "GEOP": 2050.0,
            "TEMP2M": temp_c + 273.15,
            "TMAX": tmax_c + 273.15,
            "TMIN": tmin_c + 273.15,
            "DEW2M": dew_c + 273.15,
            "CLOUD": cloud_pct / 100.0,
            "RAIN": rain_mm,
            "SRAD": srad_jm2,
            # ERA5 evaporation uses negative sign (meters of water equivalent)
            "EVAP": -(et0_mm / 1000.0),
            "SOILT1": soil_temp_c + 273.15,
            "SOILM1": soil_m,
            "LAI": 0.9 if soil_m < 0.14 else 1.4,
            "LAT": lat,
            "LON": lon,
            # Pass NaN using a known category schema so XGBoost uses its learned
            # default split for non-Rajasthan districts instead of mislabeling Delhi.
            "DISTRICT": np.nan,
        }

        try:
            values = [row.get(col, np.nan) for col in feature_cols]
            X = pd.DataFrame([values], columns=pd.Index(feature_cols))
            cat_cols = self.meta.get("cat_cols") or []
            for col in cat_cols:
                if col in X.columns:
                    X[col] = pd.Categorical(X[col], categories=_DEFAULT_DISTRICT_CATEGORIES)
            probs = model.predict_proba(X)[0]
            prob = float(probs[1] if len(probs) > 1 else probs[0])
            if not math.isfinite(prob):
                return None
            return round(max(0.0, min(1.0, prob)), 4)
        except Exception as exc:
            logger.debug("Kaggle heatwave inference failed: %s", exc)
            return None
