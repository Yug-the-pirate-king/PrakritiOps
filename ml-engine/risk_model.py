"""Inference Engine for PrakritiOps ML Risk & False-Alarm Detection.

Combines:
1. Model A — Multi-Hazard Severity Classifier (RandomForestClassifier) and
   Risk Score Regressor (GradientBoostingRegressor) -> Low/Moderate/High/Critical
   + normalized 0-100 Hyperlocal Risk Score + per-hazard breakdown.
2. Model B — False-Alarm / Anomaly Detector:
   - IsolationForest trained on physically consistent weather/AQI/soil regimes
   - Physical consistency checks (catches single-sensor contradictions such as
     200mm rain with 20% humidity & clear sky)
   - Optional spatial neighbor cross-checking across nearby wards
"""

from __future__ import annotations

import json
import statistics
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import joblib
import numpy as np
import pandas as pd

try:
    from .config import FALLBACK_BASELINES, FEATURE_NAMES, SEVERITY_TIERS
    from .data_fetcher import compute_heat_index_c, compute_india_naqi
    from .kaggle_models import KaggleHeatwaveAdapter
    from .schemas import HazardBreakdown, HazardSignal
    from .train_models import (
        ARTIFACTS_DIR,
        MODEL_VERSION,
        check_physical_consistency as _check_physical_consistency,
        composite_risk_score,
        compute_hazard_subscores,
        risk_score_to_tier,
        train_and_save,
    )
except ImportError:
    from config import FALLBACK_BASELINES, FEATURE_NAMES, SEVERITY_TIERS  # type: ignore[no-redef]
    from data_fetcher import compute_heat_index_c, compute_india_naqi  # type: ignore[no-redef]
    from kaggle_models import KaggleHeatwaveAdapter  # type: ignore[no-redef]
    from schemas import HazardBreakdown, HazardSignal  # type: ignore[no-redef]
    from train_models import (  # type: ignore[no-redef]
        ARTIFACTS_DIR,
        MODEL_VERSION,
        check_physical_consistency as _check_physical_consistency,
        composite_risk_score,
        compute_hazard_subscores,
        risk_score_to_tier,
        train_and_save,
    )


def _normalize_metrics(raw: Dict[str, Any], region: Optional[str] = None) -> Dict[str, float]:
    """Coerce incoming metrics dict into a complete FEATURE_NAMES float dict.

    Supports convenient alias keys (e.g. `temperature`, `humidity`, `rainfall`,
    `rain_rate`, `precipitation`) so external callers/mocks integrate easily.
    """
    base = dict(FALLBACK_BASELINES.get((region or "delhi").lower(), FALLBACK_BASELINES["delhi"]))

    alias_map = {
        "temperature_c": ["temperature_c", "temperature", "temp_c", "temp"],
        "humidity_pct": ["humidity_pct", "humidity", "relative_humidity"],
        "heat_index_c": ["heat_index_c", "heat_index", "apparent_temperature"],
        "rainfall_rate_mm_hr": ["rainfall_rate_mm_hr", "rain_rate", "rainfall_mm_hr", "rain_mm_hr"],
        "precipitation_24h_mm": ["precipitation_24h_mm", "rainfall_24h", "precipitation", "rainfall_mm"],
        "cloud_cover_pct": ["cloud_cover_pct", "cloud_cover"],
        "surface_pressure_hpa": ["surface_pressure_hpa", "pressure_hpa", "surface_pressure", "pressure"],
        "wind_speed_kmh": ["wind_speed_kmh", "wind_speed"],
        "aqi": ["aqi", "naqi", "india_aqi"],
        "pm2_5": ["pm2_5", "pm25"],
        "pm10": ["pm10"],
        "soil_moisture": ["soil_moisture", "soil_moisture_pct"],
        "evapotranspiration_mm": ["evapotranspiration_mm", "et0", "et0_mm"],
        "rainfall_deficit_pct": ["rainfall_deficit_pct", "rain_deficit_pct", "drought_deficit_pct"],
    }

    normalized: Dict[str, float] = {}
    for canonical, aliases in alias_map.items():
        val = None
        for key in aliases:
            if key in raw and raw[key] is not None:
                val = raw[key]
                break
        if val is None:
            normalized[canonical] = float(base[canonical])
        else:
            fval = float(val)
            # If someone passes soil moisture as percentage (e.g. 14 instead of 0.14)
            if canonical == "soil_moisture" and fval > 1.5:
                fval = fval / 100.0
            normalized[canonical] = fval

    # Derive heat index if caller provided temp & humidity without heat_index
    if not any(k in raw and raw[k] is not None for k in alias_map["heat_index_c"]):
        normalized["heat_index_c"] = compute_heat_index_c(
            normalized["temperature_c"], normalized["humidity_pct"]
        )

    # Derive rain_24h >= rain_rate if caller provided only instantaneous rain_rate
    if any(k in raw and raw[k] is not None for k in alias_map["rainfall_rate_mm_hr"]) and not any(
        k in raw and raw[k] is not None for k in alias_map["precipitation_24h_mm"]
    ):
        normalized["precipitation_24h_mm"] = max(
            normalized["precipitation_24h_mm"], normalized["rainfall_rate_mm_hr"]
        )

    # Derive AQI if caller supplied PM2.5/PM10 without AQI
    if not any(k in raw and raw[k] is not None for k in alias_map["aqi"]) and (
        "pm2_5" in raw or "pm25" in raw or "pm10" in raw
    ):
        normalized["aqi"] = compute_india_naqi(
            pm2_5=normalized["pm2_5"], pm10=normalized["pm10"]
        )

    return normalized


def _check_spatial_consistency(
    metrics: Dict[str, float],
    neighbors: Optional[List[Dict[str, Any]]],
) -> Tuple[List[str], float]:
    """Cross-check a ward's metrics against neighboring wards in the same region."""
    if not neighbors or len(neighbors) < 2:
        return [], 0.0

    reasons: List[str] = []
    penalty = 0.0

    def _median(key: str) -> Optional[float]:
        vals = [float(n[key]) for n in neighbors if key in n and n[key] is not None]
        if len(vals) < 2:
            return None
        return float(statistics.median(vals))

    med_temp = _median("temperature_c")
    if med_temp is not None and abs(metrics["temperature_c"] - med_temp) >= 10.0:
        reasons.append(
            f"Temperature ({metrics['temperature_c']:.1f}°C) deviates sharply from neighboring wards (median {med_temp:.1f}°C)."
        )
        penalty = max(penalty, 0.78)

    med_rain = _median("rainfall_rate_mm_hr")
    if med_rain is not None and metrics["rainfall_rate_mm_hr"] >= 25.0 and med_rain < 2.0:
        reasons.append(
            f"Isolated rain spike ({metrics['rainfall_rate_mm_hr']:.1f} mm/hr) while neighboring wards report {med_rain:.1f} mm/hr median."
        )
        penalty = max(penalty, 0.82)

    med_aqi = _median("aqi")
    if med_aqi is not None and metrics["aqi"] >= 320.0 and (metrics["aqi"] - med_aqi) >= 180.0:
        reasons.append(
            f"Isolated AQI spike ({metrics['aqi']:.0f}) vs neighbor median ({med_aqi:.0f}); verify local sensor or fire event."
        )
        penalty = max(penalty, 0.62)

    return reasons, round(penalty, 3)


def _select_hazard_type(subscores: Dict[str, float], risk_score: float) -> str:
    """Identify the dominant hazard type from normalized sub-scores."""
    if risk_score < 30.0:
        return "NORMAL"

    code_map = {
        "heat": "HEATWAVE",
        "flood": "FLASH_FLOOD",
        "aqi": "AIR_QUALITY",
        "drought": "DROUGHT_WATER_SCARCITY",
    }
    ordered = sorted(subscores.items(), key=lambda kv: kv[1], reverse=True)
    # Multi-hazard when at least two distinct hazards are simultaneously elevated (>= 58)
    if ordered[0][1] >= 58.0 and ordered[1][1] >= 58.0:
        # Avoid calling drought+heatwave multi-hazard unless both are genuinely high (>=65)
        pair = {ordered[0][0], ordered[1][0]}
        if pair != {"heat", "drought"} or (ordered[0][1] >= 65.0 and ordered[1][1] >= 65.0):
            return "MULTI_HAZARD"
    return code_map[ordered[0][0]]


class RiskEngine:
    """Singleton-friendly wrapper around the trained PrakritiOps ML models."""

    def __init__(self, artifacts_dir: Path = ARTIFACTS_DIR, auto_train: bool = True) -> None:
        self.artifacts_dir = artifacts_dir
        self._load_or_train(auto_train=auto_train)
        self.kaggle_heatwave = KaggleHeatwaveAdapter()

    def _load_or_train(self, auto_train: bool = True) -> None:
        required = [
            "severity_classifier.joblib",
            "risk_regressor.joblib",
            "anomaly_detector.joblib",
            "anomaly_scaler.joblib",
            "metrics.json",
        ]
        missing = [f for f in required if not (self.artifacts_dir / f).exists()]
        if missing:
            if not auto_train:
                raise FileNotFoundError(f"Missing ML artifacts in {self.artifacts_dir}: {missing}")
            train_and_save()

        try:
            self.clf = joblib.load(self.artifacts_dir / "severity_classifier.joblib")
            self.reg = joblib.load(self.artifacts_dir / "risk_regressor.joblib")
            self.iso = joblib.load(self.artifacts_dir / "anomaly_detector.joblib")
            self.scaler = joblib.load(self.artifacts_dir / "anomaly_scaler.joblib")
            self.metrics: Dict[str, Any] = json.loads(
                (self.artifacts_dir / "metrics.json").read_text(encoding="utf-8")
            )
        except Exception:
            if not auto_train:
                raise
            train_and_save()
            self.clf = joblib.load(self.artifacts_dir / "severity_classifier.joblib")
            self.reg = joblib.load(self.artifacts_dir / "risk_regressor.joblib")
            self.iso = joblib.load(self.artifacts_dir / "anomaly_detector.joblib")
            self.scaler = joblib.load(self.artifacts_dir / "anomaly_scaler.joblib")
            self.metrics = json.loads(
                (self.artifacts_dir / "metrics.json").read_text(encoding="utf-8")
            )

    def get_metrics(self) -> Dict[str, Any]:
        """Return saved training/evaluation metrics and feature importances."""
        return dict(self.metrics)

    def assess_location(
        self,
        location_data: Dict[str, Any],
        neighbor_metrics: Optional[List[Dict[str, Any]]] = None,
    ) -> HazardSignal:
        """Predict hyperlocal risk score, severity tier, and false-alarm risk."""
        raw_input = location_data.get("raw_metrics")
        if raw_input is None:
            # Allow flat dicts passed directly with metric keys at top level
            raw_input = location_data

        region = location_data.get("region")
        location_name = str(location_data.get("location") or location_data.get("ward") or "Unknown Location")
        metrics = _normalize_metrics(raw_input, region=region)

        # Preserve full original raw metrics plus normalized keys
        merged_raw = dict(raw_input) if isinstance(raw_input, dict) else {}
        for k, v in metrics.items():
            merged_raw[k] = round(v, 4) if k == "soil_moisture" else round(v, 2)
        merged_raw.setdefault("data_source", "api_input")
        merged_raw.setdefault("observed_at", datetime.now(timezone.utc).isoformat())

        X_df = pd.DataFrame([[metrics[f] for f in FEATURE_NAMES]], columns=FEATURE_NAMES)

        # Model A1: Severity probabilities & tier
        probs_arr = self.clf.predict_proba(X_df)[0]
        severity_probs = {
            SEVERITY_TIERS[i]: round(float(probs_arr[i]), 3) for i in range(len(SEVERITY_TIERS))
        }
        clf_tier_idx = int(np.argmax(probs_arr))
        clf_tier = SEVERITY_TIERS[clf_tier_idx]
        max_clf_prob = float(probs_arr[clf_tier_idx])

        # Model A2: Normalized 0-100 risk score blended smoothly with physics sub-scores
        subscores = compute_hazard_subscores(metrics)

        # Optional Kaggle XGBoost heatwave model confirmation blend
        kw_input = dict(merged_raw)
        kw_input.setdefault("observed_at", merged_raw.get("observed_at"))
        kw_prob = self.kaggle_heatwave.predict_heatwave_prob(
            kw_input,
            latitude=location_data.get("latitude"),
            longitude=location_data.get("longitude"),
        )
        if kw_prob is not None:
            kw_pct = kw_prob * 100.0
            merged_raw["kaggle_heatwave_prob"] = round(kw_prob, 4)
            merged_raw["kaggle_heatwave_model"] = "heatwave.ubj"
            if kw_prob >= 0.5:
                subscores["heat"] = round(max(subscores["heat"], 0.65 * subscores["heat"] + 0.35 * kw_pct), 1)
            else:
                # Keep gentle blend below the 43.16°C Rajasthan threshold so 40-42°C Delhi heatwaves stay High
                subscores["heat"] = round(0.88 * subscores["heat"] + 0.12 * kw_pct, 1)

        physics_score = composite_risk_score(subscores)
        ml_score = float(np.clip(self.reg.predict(X_df)[0], 0.0, 100.0))
        risk_score = round(float(np.clip(0.65 * ml_score + 0.35 * physics_score, 0.0, 100.0)), 1)

        # Align severity tier cleanly with final blended score
        blended_tier = risk_score_to_tier(risk_score)
        severity_tier = blended_tier if abs(SEVERITY_TIERS.index(blended_tier) - clf_tier_idx) <= 1 else clf_tier
        hazard_type = _select_hazard_type(subscores, risk_score)

        # Model B: False-Alarm / Anomaly detection (Isolation Forest + Physics + Spatial)
        X_scaled = self.scaler.transform(X_df)
        raw_decision = float(self.iso.decision_function(X_scaled)[0])
        iso_is_outlier = bool(self.iso.predict(X_scaled)[0] == -1)
        # Map decision_function (approx -0.25..+0.20) to normalized anomaly score [0..1]
        iso_anom_score = float(np.clip((0.02 - raw_decision) / 0.24, 0.0, 1.0))

        rule_reasons, rule_penalty = _check_physical_consistency(metrics)
        ext_neighbors = neighbor_metrics if neighbor_metrics is not None else location_data.get("neighbor_metrics")
        spatial_reasons, spatial_penalty = _check_spatial_consistency(metrics, ext_neighbors)

        anomaly_reasons = list(rule_reasons) + list(spatial_reasons)
        anomaly_score = round(
            float(
                np.clip(
                    max(rule_penalty, spatial_penalty, iso_anom_score * 0.72),
                    0.0,
                    1.0,
                )
            ),
            3,
        )

        # Flag false alarm if physics/spatial rules trigger OR IsolationForest flags a strong outlier
        if iso_is_outlier and not anomaly_reasons and iso_anom_score >= 0.45:
            anomaly_reasons.append(
                f"Isolation Forest flagged an unusual multi-sensor combination (anomaly score {iso_anom_score:.2f})."
            )

        is_false_alarm_risk = bool(
            rule_penalty >= 0.70
            or spatial_penalty >= 0.62
            or (iso_is_outlier and iso_anom_score >= 0.50)
        )

        # Calibrated confidence score (0..1): penalize heavily when anomalies are detected
        base_confidence = 0.62 + 0.34 * max_clf_prob
        if merged_raw.get("data_source") == "fallback_synthetic":
            base_confidence -= 0.12
        confidence = base_confidence * (1.0 - 0.78 * anomaly_score)
        if is_false_alarm_risk:
            confidence = min(confidence, 0.36)
        confidence_score = round(float(np.clip(confidence, 0.05, 0.99)), 3)

        # LangGraph routing & recommended coordinator action
        if is_false_alarm_risk:
            routing_tier = "EMERGENCY" if (risk_score >= 35.0 or rule_penalty >= 0.70) else "ROUTINE"
            recommended_action = "HITL_REVIEW_POSSIBLE_FALSE_ALARM"
        elif severity_tier in ("High", "Critical"):
            routing_tier = "EMERGENCY"
            recommended_action = "HITL_APPROVE_EMERGENCY"
        else:
            routing_tier = "ROUTINE"
            recommended_action = "AUTO_PUBLISH"

        return HazardSignal(
            location=location_name,
            ward_id=location_data.get("ward_id"),
            region=region,
            ward=location_data.get("ward"),
            district=location_data.get("district"),
            latitude=location_data.get("latitude"),
            longitude=location_data.get("longitude"),
            hazard_type=hazard_type,  # type: ignore[arg-type]
            severity_tier=severity_tier,  # type: ignore[arg-type]
            routing_tier=routing_tier,  # type: ignore[arg-type]
            risk_score=risk_score,
            severity_probabilities=severity_probs,
            confidence_score=confidence_score,
            is_false_alarm_risk=is_false_alarm_risk,
            false_alarm_warning=is_false_alarm_risk,
            anomaly_score=anomaly_score,
            anomaly_reasons=anomaly_reasons,
            recommended_action=recommended_action,
            hazard_breakdown=HazardBreakdown(**subscores),
            raw_metrics=merged_raw,
            model_version=MODEL_VERSION,
        )

    def assess_batch(self, locations: List[Dict[str, Any]]) -> List[HazardSignal]:
        """Score a batch of wards with automatic intra-region spatial cross-checking."""
        by_region: Dict[str, List[Dict[str, Any]]] = {}
        for item in locations:
            reg = str(item.get("region") or "default").lower()
            by_region.setdefault(reg, []).append(item)

        signals: List[HazardSignal] = []
        for item in locations:
            reg = str(item.get("region") or "default").lower()
            peers = [
                _normalize_metrics(p.get("raw_metrics") or p, region=reg)
                for p in by_region.get(reg, [])
                if p is not item
            ]
            signals.append(self.assess_location(item, neighbor_metrics=peers if len(peers) >= 2 else None))
        return signals


_ENGINE: Optional[RiskEngine] = None


def get_engine() -> RiskEngine:
    """Return a lazily initialized singleton RiskEngine."""
    global _ENGINE
    if _ENGINE is None:
        _ENGINE = RiskEngine(auto_train=True)
    return _ENGINE
