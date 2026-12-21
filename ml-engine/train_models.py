"""Train and evaluate PrakritiOps ML models.

Model A (Multi-Hazard Severity & Risk):
  - RandomForestClassifier -> severity_tier (Low | Moderate | High | Critical)
  - GradientBoostingRegressor -> normalized risk_score (0..100)

Model B (False-Alarm / Sensor Anomaly Detector):
  - StandardScaler + IsolationForest trained strictly on physically consistent
    environmental regimes (normal weather + genuine heatwaves, flash floods,
    smog episodes, and droughts) so real disasters are NOT falsely suppressed.

Saves trained joblib artifacts and evaluation metrics to ml-engine/artifacts/.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Tuple

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import GradientBoostingRegressor, IsolationForest, RandomForestClassifier
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    mean_absolute_error,
    precision_score,
    r2_score,
    recall_score,
    root_mean_squared_error,
)
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler

try:
    from .config import FEATURE_NAMES, SEVERITY_TIERS
    from .data_fetcher import compute_heat_index_c, compute_india_naqi
except ImportError:
    from config import FEATURE_NAMES, SEVERITY_TIERS  # type: ignore[no-redef]
    from data_fetcher import compute_heat_index_c, compute_india_naqi  # type: ignore[no-redef]

ARTIFACTS_DIR = Path(__file__).resolve().parent / "artifacts"
MODEL_VERSION = "prakritiops-ml-1.0"


def compute_hazard_subscores(row: Dict[str, float]) -> Dict[str, float]:
    """Compute IMD / CPCB / NDMA / MahaWRD-anchored hazard sub-scores (0..100).

    Used both as ground-truth calibration during synthetic dataset generation
    and as explainable per-hazard breakdowns during inference.
    """
    temp = float(row["temperature_c"])
    heat_idx = float(row["heat_index_c"])
    rain_rate = max(0.0, float(row["rainfall_rate_mm_hr"]))
    rain_24h = max(0.0, float(row["precipitation_24h_mm"]))
    aqi = max(0.0, float(row["aqi"]))
    soil = max(0.0, min(1.0, float(row["soil_moisture"])))
    et0 = max(0.0, float(row["evapotranspiration_mm"]))
    deficit = max(0.0, min(100.0, float(row["rainfall_deficit_pct"])))

    # 1. Heatwave sub-score (IMD plains criteria: 40°C heatwave, 45°C severe, 47°C extreme)
    effective_heat = max(temp, heat_idx - 2.2)
    if effective_heat <= 30.0:
        heat_score = np.interp(effective_heat, [15.0, 30.0], [2.0, 18.0])
    elif effective_heat <= 37.0:
        heat_score = np.interp(effective_heat, [30.0, 37.0], [18.0, 42.0])
    elif effective_heat <= 42.0:
        heat_score = np.interp(effective_heat, [37.0, 42.0], [42.0, 68.0])
    elif effective_heat <= 45.5:
        heat_score = np.interp(effective_heat, [42.0, 45.5], [68.0, 88.0])
    else:
        heat_score = np.interp(effective_heat, [45.5, 50.0], [88.0, 100.0])

    # 2. Flash Flood sub-score (NDMA / IMD rain intensity: >15mm/hr heavy, >50mm/hr extreme)
    rate_score = float(np.interp(rain_rate, [0.0, 2.5, 10.0, 25.0, 50.0, 100.0], [0.0, 15.0, 38.0, 65.0, 86.0, 100.0]))
    cum_score = float(np.interp(rain_24h, [0.0, 15.0, 40.0, 80.0, 130.0, 220.0], [0.0, 15.0, 38.0, 62.0, 82.0, 100.0]))
    flood_score = max(rate_score, cum_score * 0.92) + 0.12 * min(rate_score, cum_score)
    flood_score = float(np.clip(flood_score, 0.0, 100.0))

    # 3. Air Quality sub-score (CPCB NAQI: 0-50 Good, 101-200 Mod, 201-300 Poor, 301-400 V.Poor, 401+ Severe)
    aqi_score = float(
        np.interp(
            aqi,
            [0.0, 50.0, 100.0, 200.0, 300.0, 400.0, 500.0],
            [2.0, 14.0, 30.0, 50.0, 70.0, 88.0, 100.0],
        )
    )

    # 4. Drought / Water Scarcity sub-score (soil moisture + ET0 + rainfall deficit)
    soil_dryness = float(np.interp(soil, [0.04, 0.09, 0.14, 0.22, 0.35], [100.0, 80.0, 58.0, 28.0, 4.0]))
    et0_stress = float(np.interp(et0, [1.5, 3.5, 5.5, 7.5, 10.0], [5.0, 22.0, 48.0, 76.0, 98.0]))
    drought_raw = 0.45 * soil_dryness + 0.35 * deficit + 0.20 * et0_stress
    # Active rainfall dampens acute drought score
    if rain_24h >= 20.0:
        drought_raw *= 0.45
    elif rain_24h >= 5.0:
        drought_raw *= 0.72
    drought_score = float(np.clip(drought_raw, 0.0, 100.0))

    return {
        "heat": round(float(np.clip(heat_score, 0.0, 100.0)), 1),
        "flood": round(flood_score, 1),
        "aqi": round(aqi_score, 1),
        "drought": round(drought_score, 1),
    }


def composite_risk_score(subscores: Dict[str, float]) -> float:
    """Combine per-hazard sub-scores into a single normalized 0..100 risk score."""
    ordered = sorted(subscores.values(), reverse=True)
    # Dominated by worst hazard, with compounding lift if secondary hazards co-occur
    score = ordered[0] + 0.16 * max(0.0, ordered[1] - 35.0) + 0.06 * max(0.0, ordered[2] - 40.0)
    return round(float(np.clip(score, 0.0, 100.0)), 1)


def risk_score_to_tier(score: float) -> str:
    """Map normalized 0..100 risk score to discrete severity tier."""
    if score < 30.0:
        return "Low"
    if score < 55.0:
        return "Moderate"
    if score < 76.0:
        return "High"
    return "Critical"


def _make_consistent_sample(rng: np.random.Generator, regime: str) -> Dict[str, float]:
    """Generate a single physically consistent weather/AQI/soil observation."""
    if regime == "normal_mild":
        temp = rng.uniform(18.0, 32.0)
        humidity = rng.uniform(35.0, 72.0)
        rain_rate = float(rng.choice([0.0, 0.0, 0.0, rng.uniform(0.1, 1.5)]))
        rain_24h = rain_rate * rng.uniform(1.0, 4.0)
        cloud = rng.uniform(5.0, 50.0) if rain_rate == 0 else rng.uniform(45.0, 80.0)
        pressure = rng.normal(1013.0, 4.0)
        wind = rng.uniform(4.0, 18.0)
        pm2_5 = rng.uniform(12.0, 55.0)
        pm10 = pm2_5 * rng.uniform(1.5, 2.3)
        soil = rng.uniform(0.19, 0.34)
        et0 = rng.uniform(2.5, 5.2)
        deficit = rng.uniform(0.0, 35.0)
    elif regime == "moderate_warm_urban":
        temp = rng.uniform(32.0, 39.5)
        humidity = rng.uniform(28.0, 62.0)
        rain_rate = 0.0
        rain_24h = rng.uniform(0.0, 2.0)
        cloud = rng.uniform(5.0, 35.0)
        pressure = rng.normal(1006.5, 3.5)
        wind = rng.uniform(6.0, 20.0)
        pm2_5 = rng.uniform(45.0, 105.0)
        pm10 = pm2_5 * rng.uniform(1.6, 2.4)
        soil = rng.uniform(0.15, 0.27)
        et0 = rng.uniform(4.5, 7.0)
        deficit = rng.uniform(20.0, 55.0)
    elif regime == "borderline_high":
        # Covers the Moderate/High/Critical boundary for sharper classification
        subtype = str(rng.choice(["heat", "rain", "aqi", "drought"]))
        if subtype == "heat":
            temp = rng.uniform(39.0, 43.0)
            humidity = rng.uniform(20.0, 42.0)
            rain_rate, rain_24h, cloud = 0.0, 0.0, rng.uniform(5.0, 25.0)
            pressure, wind = rng.normal(1004.0, 3.0), rng.uniform(8.0, 22.0)
            pm2_5 = rng.uniform(45.0, 95.0)
            pm10 = pm2_5 * rng.uniform(1.7, 2.4)
            soil, et0, deficit = rng.uniform(0.14, 0.24), rng.uniform(5.5, 7.5), rng.uniform(35.0, 68.0)
        elif subtype == "rain":
            temp = rng.uniform(24.0, 30.0)
            humidity = rng.uniform(78.0, 94.0)
            rain_rate = rng.uniform(14.0, 36.0)
            rain_24h = max(rain_rate * rng.uniform(1.2, 2.2), rng.uniform(45.0, 105.0))
            cloud = rng.uniform(80.0, 98.0)
            pressure, wind = rng.normal(998.0, 3.5), rng.uniform(14.0, 36.0)
            pm2_5 = rng.uniform(12.0, 38.0)
            pm10 = pm2_5 * rng.uniform(1.4, 2.0)
            soil, et0, deficit = rng.uniform(0.32, 0.48), rng.uniform(1.8, 3.2), rng.uniform(0.0, 12.0)
        elif subtype == "aqi":
            temp = rng.uniform(14.0, 26.0)
            humidity = rng.uniform(48.0, 78.0)
            rain_rate, rain_24h, cloud = 0.0, 0.0, rng.uniform(15.0, 55.0)
            pressure, wind = rng.normal(1015.0, 3.0), rng.uniform(2.5, 10.0)
            pm2_5 = rng.uniform(90.0, 145.0)
            pm10 = pm2_5 * rng.uniform(1.5, 2.1)
            soil, et0, deficit = rng.uniform(0.18, 0.30), rng.uniform(2.0, 3.8), rng.uniform(10.0, 45.0)
        else:
            temp = rng.uniform(32.0, 38.5)
            humidity = rng.uniform(24.0, 46.0)
            rain_rate, rain_24h, cloud = 0.0, 0.0, rng.uniform(5.0, 30.0)
            pressure, wind = rng.normal(1008.0, 3.0), rng.uniform(8.0, 22.0)
            pm2_5 = rng.uniform(28.0, 75.0)
            pm10 = pm2_5 * rng.uniform(1.7, 2.5)
            soil, et0, deficit = rng.uniform(0.09, 0.16), rng.uniform(5.5, 7.8), rng.uniform(55.0, 82.0)
    elif regime == "heatwave":
        temp = rng.uniform(40.5, 48.0)
        humidity = rng.uniform(14.0, 38.0)
        rain_rate = 0.0
        rain_24h = 0.0
        cloud = rng.uniform(0.0, 22.0)
        pressure = rng.normal(1002.0, 3.0)
        wind = rng.uniform(8.0, 26.0)
        pm2_5 = rng.uniform(55.0, 130.0)
        pm10 = pm2_5 * rng.uniform(1.8, 2.8)
        soil = rng.uniform(0.08, 0.19)
        et0 = rng.uniform(6.5, 9.8)
        deficit = rng.uniform(45.0, 92.0)
    elif regime == "monsoon_rain":
        temp = rng.uniform(24.0, 32.0)
        humidity = rng.uniform(72.0, 95.0)
        rain_rate = rng.uniform(2.0, 18.0)
        rain_24h = rng.uniform(18.0, 65.0)
        cloud = rng.uniform(72.0, 100.0)
        pressure = rng.normal(1001.0, 3.5)
        wind = rng.uniform(10.0, 32.0)
        pm2_5 = rng.uniform(10.0, 42.0)
        pm10 = pm2_5 * rng.uniform(1.4, 2.1)
        soil = rng.uniform(0.30, 0.48)
        et0 = rng.uniform(1.8, 3.8)
        deficit = rng.uniform(0.0, 22.0)
    elif regime == "flash_flood":
        temp = rng.uniform(22.0, 30.0)
        humidity = rng.uniform(84.0, 99.0)
        rain_rate = rng.uniform(24.0, 95.0)
        rain_24h = max(rain_rate * rng.uniform(1.4, 3.2), rng.uniform(70.0, 220.0))
        cloud = rng.uniform(86.0, 100.0)
        pressure = rng.normal(994.0, 4.5)
        wind = rng.uniform(18.0, 58.0)
        pm2_5 = rng.uniform(8.0, 35.0)
        pm10 = pm2_5 * rng.uniform(1.3, 2.0)
        soil = rng.uniform(0.36, 0.55)
        et0 = rng.uniform(1.2, 3.0)
        deficit = rng.uniform(0.0, 10.0)
    elif regime == "severe_aqi":
        temp = rng.uniform(11.0, 26.0)
        humidity = rng.uniform(42.0, 82.0)
        rain_rate = 0.0
        rain_24h = 0.0
        cloud = rng.uniform(10.0, 65.0)
        pressure = rng.normal(1016.0, 3.5)
        wind = rng.uniform(1.5, 8.5)
        pm2_5 = rng.uniform(110.0, 340.0)
        pm10 = pm2_5 * rng.uniform(1.45, 2.05)
        soil = rng.uniform(0.16, 0.30)
        et0 = rng.uniform(1.6, 3.6)
        deficit = rng.uniform(10.0, 55.0)
    elif regime == "drought_scarcity":
        temp = rng.uniform(33.0, 43.5)
        humidity = rng.uniform(18.0, 42.0)
        rain_rate = 0.0
        rain_24h = rng.uniform(0.0, 0.5)
        cloud = rng.uniform(2.0, 28.0)
        pressure = rng.normal(1007.0, 3.5)
        wind = rng.uniform(8.0, 24.0)
        pm2_5 = rng.uniform(28.0, 95.0)
        pm10 = pm2_5 * rng.uniform(1.8, 2.7)
        soil = rng.uniform(0.04, 0.13)
        et0 = rng.uniform(6.2, 9.6)
        deficit = rng.uniform(65.0, 100.0)
    else:  # multi_hazard (heatwave + dust/AQI + drought)
        temp = rng.uniform(41.0, 47.0)
        humidity = rng.uniform(18.0, 42.0)
        rain_rate = 0.0
        rain_24h = 0.0
        cloud = rng.uniform(5.0, 30.0)
        pressure = rng.normal(1001.5, 3.0)
        wind = rng.uniform(10.0, 30.0)
        pm2_5 = rng.uniform(115.0, 240.0)
        pm10 = pm2_5 * rng.uniform(1.9, 2.6)
        soil = rng.uniform(0.05, 0.12)
        et0 = rng.uniform(7.0, 9.9)
        deficit = rng.uniform(72.0, 100.0)

    heat_index = compute_heat_index_c(float(temp), float(humidity))
    aqi = compute_india_naqi(pm2_5=float(pm2_5), pm10=float(pm10))

    return {
        "temperature_c": round(float(temp), 2),
        "humidity_pct": round(float(np.clip(humidity, 5.0, 100.0)), 2),
        "heat_index_c": round(float(heat_index), 2),
        "rainfall_rate_mm_hr": round(float(max(0.0, rain_rate)), 2),
        "precipitation_24h_mm": round(float(max(0.0, rain_24h)), 2),
        "cloud_cover_pct": round(float(np.clip(cloud, 0.0, 100.0)), 2),
        "surface_pressure_hpa": round(float(pressure), 2),
        "wind_speed_kmh": round(float(max(0.5, wind)), 2),
        "aqi": round(float(aqi), 2),
        "pm2_5": round(float(pm2_5), 2),
        "pm10": round(float(pm10), 2),
        "soil_moisture": round(float(np.clip(soil, 0.02, 0.65)), 4),
        "evapotranspiration_mm": round(float(max(0.5, et0)), 2),
        "rainfall_deficit_pct": round(float(np.clip(deficit, 0.0, 100.0)), 2),
    }


def _inject_sensor_anomaly(rng: np.random.Generator, base_row: Dict[str, float]) -> Tuple[Dict[str, float], str]:
    """Corrupt a clean observation with a realistic broken-sensor contradiction."""
    row = dict(base_row)
    fault = str(
        rng.choice(
            [
                "phantom_rain_spike",
                "phantom_heat_spike",
                "aqi_pm_mismatch",
                "soil_rain_mismatch",
                "pressure_humidity_glitch",
            ]
        )
    )
    if fault == "phantom_rain_spike":
        # Classic broken tipping-bucket rain gauge: huge rain with dry sunny sky
        row["rainfall_rate_mm_hr"] = round(float(rng.uniform(45.0, 220.0)), 2)
        row["precipitation_24h_mm"] = round(float(rng.uniform(45.0, 260.0)), 2)
        row["humidity_pct"] = round(float(rng.uniform(12.0, 36.0)), 2)
        row["cloud_cover_pct"] = round(float(rng.uniform(0.0, 22.0)), 2)
        row["surface_pressure_hpa"] = round(float(rng.uniform(1012.0, 1022.0)), 2)
    elif fault == "phantom_heat_spike":
        # Overheated/unshielded thermistor reporting extreme heat with cool heat index or absurd temp
        if rng.random() < 0.55:
            row["temperature_c"] = round(float(rng.uniform(53.5, 68.0)), 2)
            row["heat_index_c"] = round(float(rng.uniform(25.0, 36.0)), 2)
        else:
            row["temperature_c"] = round(float(rng.uniform(47.0, 56.0)), 2)
            row["humidity_pct"] = round(float(rng.uniform(80.0, 96.0)), 2)
            row["cloud_cover_pct"] = round(float(rng.uniform(85.0, 100.0)), 2)
            row["rainfall_rate_mm_hr"] = round(float(rng.uniform(20.0, 55.0)), 2)
    elif fault == "aqi_pm_mismatch":
        # Broken optical particulate counter: extreme AQI with clean PM2.5/PM10 or inverted PM ratio
        if rng.random() < 0.55:
            row["aqi"] = round(float(rng.uniform(360.0, 580.0)), 2)
            row["pm2_5"] = round(float(rng.uniform(4.0, 18.0)), 2)
            row["pm10"] = round(float(rng.uniform(8.0, 30.0)), 2)
        else:
            row["pm2_5"] = round(float(rng.uniform(180.0, 360.0)), 2)
            row["pm10"] = round(float(rng.uniform(15.0, 55.0)), 2)
            row["aqi"] = round(float(rng.uniform(20.0, 65.0)), 2)
    elif fault == "soil_rain_mismatch":
        # Corrupted soil moisture probe contradicting heavy rain or extreme drought
        if rng.random() < 0.5:
            row["precipitation_24h_mm"] = round(float(rng.uniform(60.0, 180.0)), 2)
            row["rainfall_rate_mm_hr"] = round(float(rng.uniform(20.0, 60.0)), 2)
            row["humidity_pct"] = round(float(rng.uniform(85.0, 98.0)), 2)
            row["cloud_cover_pct"] = round(float(rng.uniform(85.0, 100.0)), 2)
            row["soil_moisture"] = round(float(rng.uniform(0.01, 0.04)), 4)
        else:
            row["precipitation_24h_mm"] = 0.0
            row["rainfall_deficit_pct"] = round(float(rng.uniform(82.0, 100.0)), 2)
            row["soil_moisture"] = round(float(rng.uniform(0.72, 0.96)), 4)
    else:
        # Impossible / wildly drifting barometer or humidity sensor
        row["surface_pressure_hpa"] = round(float(rng.choice([rng.uniform(840.0, 920.0), rng.uniform(1065.0, 1120.0)])), 2)
        row["humidity_pct"] = round(float(rng.choice([rng.uniform(1.0, 4.0), rng.uniform(99.0, 100.0)])), 2)
    return row, fault


def check_physical_consistency(metrics: Dict[str, float]) -> Tuple[List[str], float]:
    """Check physics & sensor-range consistency rules.

    Returns (reasons, rule_anomaly_penalty in [0.0, 1.0]).
    Shared by both training-time hybrid evaluation and runtime inference.
    """
    reasons: List[str] = []
    penalty = 0.0

    temp = metrics["temperature_c"]
    humidity = metrics["humidity_pct"]
    heat_idx = metrics["heat_index_c"]
    rain_rate = metrics["rainfall_rate_mm_hr"]
    rain_24h = metrics["precipitation_24h_mm"]
    cloud = metrics["cloud_cover_pct"]
    pressure = metrics["surface_pressure_hpa"]
    wind = metrics["wind_speed_kmh"]
    aqi = metrics["aqi"]
    pm2_5 = metrics["pm2_5"]
    pm10 = metrics["pm10"]
    soil = metrics["soil_moisture"]
    deficit = metrics["rainfall_deficit_pct"]

    if humidity < 0.0 or humidity > 100.0:
        reasons.append(f"Impossible humidity sensor reading ({humidity:.1f}% outside 0-100%).")
        penalty = max(penalty, 0.90)
    if temp < -15.0 or temp > 53.0:
        reasons.append(f"Extreme/uncalibrated temperature reading ({temp:.1f}°C exceeds regional physical bounds).")
        penalty = max(penalty, 0.88)
    if rain_rate < 0.0 or rain_24h < 0.0 or aqi < 0.0 or pm2_5 < 0.0 or pm10 < 0.0 or wind < 0.0:
        reasons.append("Negative reading detected on rain, wind, or air-quality sensor.")
        penalty = max(penalty, 0.90)
    if pressure < 940.0 or pressure > 1055.0:
        reasons.append(f"Abnormal surface pressure glitch ({pressure:.1f} hPa).")
        penalty = max(penalty, 0.78)

    # Cross-sensor contradiction 1: Broken rain gauge / phantom flash flood
    if rain_rate >= 25.0 and (humidity < 45.0 or cloud < 30.0):
        reasons.append(
            f"Rain sensor reports {rain_rate:.1f} mm/hr while humidity is {humidity:.1f}% "
            f"and cloud cover is {cloud:.1f}% (likely broken tipping-bucket gauge)."
        )
        penalty = max(penalty, 0.92)
    elif rain_24h >= 50.0 and humidity < 40.0 and cloud < 25.0:
        reasons.append(
            f"24h precipitation ({rain_24h:.1f} mm) conflicts with dry air ({humidity:.1f}% RH, {cloud:.1f}% cloud)."
        )
        penalty = max(penalty, 0.85)

    # Cross-sensor contradiction 2: Rain rate exceeds 24h cumulative total wildly
    if rain_rate > 15.0 and rain_rate > rain_24h * 1.6 + 5.0:
        reasons.append(
            f"Instantaneous rain spike ({rain_rate:.1f} mm/hr) exceeds 24h total ({rain_24h:.1f} mm)."
        )
        penalty = max(penalty, 0.76)

    # Cross-sensor contradiction 3: Overheated / unshielded temperature sensor
    if temp >= 44.0 and rain_rate >= 15.0 and cloud >= 80.0:
        reasons.append(
            f"Extreme heat ({temp:.1f}°C) conflicts with heavy storm conditions ({rain_rate:.1f} mm/hr, {cloud:.1f}% cloud)."
        )
        penalty = max(penalty, 0.86)
    if temp >= 40.0 and (temp - heat_idx) > 9.0:
        reasons.append(
            f"Temperature ({temp:.1f}°C) diverges sharply from apparent heat index ({heat_idx:.1f}°C)."
        )
        penalty = max(penalty, 0.80)

    # Cross-sensor contradiction 4: AQI vs particulate mismatch
    if aqi >= 280.0 and pm2_5 < 25.0 and pm10 < 50.0:
        reasons.append(
            f"AQI spike ({aqi:.0f}) not corroborated by particulate sensors (PM2.5={pm2_5:.1f}, PM10={pm10:.1f} µg/m³)."
        )
        penalty = max(penalty, 0.88)
    if pm2_5 > 30.0 and pm10 > 0.0 and pm2_5 > pm10 * 1.35:
        reasons.append(
            f"PM2.5 ({pm2_5:.1f}) physically exceeds PM10 ({pm10:.1f}); optical counter likely miscalibrated."
        )
        penalty = max(penalty, 0.84)
    if pm2_5 >= 140.0 and aqi < 120.0:
        reasons.append(
            f"Reported AQI ({aqi:.0f}) is inconsistent with severe PM2.5 reading ({pm2_5:.1f} µg/m³)."
        )
        penalty = max(penalty, 0.75)

    # Cross-sensor contradiction 5: Soil moisture vs rainfall/drought
    if rain_24h >= 45.0 and soil < 0.06:
        reasons.append(
            f"Soil moisture ({soil:.2f} m³/m³) remains bone-dry despite {rain_24h:.1f} mm rain in 24h."
        )
        penalty = max(penalty, 0.78)
    if deficit >= 75.0 and rain_24h < 1.0 and soil > 0.65:
        reasons.append(
            f"Soil sensor saturated ({soil:.2f} m³/m³) during severe rainfall deficit ({deficit:.0f}%)."
        )
        penalty = max(penalty, 0.82)

    return reasons, round(penalty, 3)


def generate_training_data(n_samples: int = 5000, seed: int = 42) -> Tuple[pd.DataFrame, np.ndarray, np.ndarray]:
    """Generate physics-grounded synthetic dataset spanning all hazard regimes."""
    rng = np.random.default_rng(seed)
    regimes = [
        ("normal_mild", 0.22),
        ("moderate_warm_urban", 0.14),
        ("borderline_high", 0.18),
        ("heatwave", 0.10),
        ("monsoon_rain", 0.09),
        ("flash_flood", 0.08),
        ("severe_aqi", 0.08),
        ("drought_scarcity", 0.07),
        ("multi_hazard", 0.04),
    ]
    names = [r[0] for r in regimes]
    probs = [r[1] for r in regimes]

    rows: List[Dict[str, float]] = []
    risk_scores: List[float] = []
    tier_labels: List[int] = []

    for _ in range(n_samples):
        regime = str(rng.choice(names, p=probs))
        sample = _make_consistent_sample(rng, regime)
        sub = compute_hazard_subscores(sample)
        score = composite_risk_score(sub)
        # Small sensor noise so classifiers generalize smoothly around thresholds
        noisy_score = float(np.clip(score + rng.normal(0.0, 1.8), 0.0, 100.0))
        tier = risk_score_to_tier(noisy_score)
        rows.append(sample)
        risk_scores.append(score)
        tier_labels.append(SEVERITY_TIERS.index(tier))

    df = pd.DataFrame(rows)[FEATURE_NAMES]
    return df, np.array(risk_scores, dtype=float), np.array(tier_labels, dtype=int)


def train_and_save(n_samples: int = 4000, seed: int = 42) -> Dict[str, Any]:
    """Train Model A & Model B, evaluate on held-out splits, and save artifacts."""
    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
    X, y_score, y_tier = generate_training_data(n_samples=n_samples, seed=seed)

    X_train, X_test, y_tier_train, y_tier_test, y_score_train, y_score_test = train_test_split(
        X, y_tier, y_score, test_size=0.25, random_state=seed, stratify=y_tier
    )

    # --- Model A1: Multi-Hazard Severity Classifier ---
    clf = RandomForestClassifier(
        n_estimators=220,
        max_depth=14,
        min_samples_leaf=2,
        class_weight="balanced",
        random_state=seed,
        n_jobs=-1,
    )
    clf.fit(X_train, y_tier_train)
    y_tier_pred = clf.predict(X_test)

    acc = float(accuracy_score(y_tier_test, y_tier_pred))
    macro_f1 = float(f1_score(y_tier_test, y_tier_pred, average="macro"))
    weighted_f1 = float(f1_score(y_tier_test, y_tier_pred, average="weighted"))
    cm = confusion_matrix(y_tier_test, y_tier_pred, labels=[0, 1, 2, 3]).tolist()
    report = classification_report(
        y_tier_test, y_tier_pred, target_names=SEVERITY_TIERS, output_dict=True, zero_division=0
    )

    # --- Model A2: Normalized 0-100 Risk Score Regressor ---
    reg = GradientBoostingRegressor(
        n_estimators=220,
        max_depth=4,
        learning_rate=0.06,
        subsample=0.85,
        random_state=seed,
    )
    reg.fit(X_train, y_score_train)
    y_score_pred = np.clip(reg.predict(X_test), 0.0, 100.0)
    r2 = float(r2_score(y_score_test, y_score_pred))
    mae = float(mean_absolute_error(y_score_test, y_score_pred))
    rmse = float(root_mean_squared_error(y_score_test, y_score_pred))

    # --- Model B: Isolation Forest False-Alarm / Anomaly Detector ---
    scaler = StandardScaler()
    X_train_scaled = scaler.fit_transform(X_train)
    iso = IsolationForest(
        n_estimators=240,
        contamination=0.02,
        max_samples="auto",
        random_state=seed,
        n_jobs=-1,
    )
    iso.fit(X_train_scaled)

    # Evaluate anomaly detector against held-out real events + injected broken-sensor faults
    rng = np.random.default_rng(seed + 101)
    clean_eval_rows = X_test.iloc[:500].to_dict(orient="records")
    fault_eval_rows = []
    fault_types: Dict[str, int] = {}
    for base in X_test.iloc[500:800].to_dict(orient="records"):
        corrupted, fault_name = _inject_sensor_anomaly(rng, base)
        fault_eval_rows.append(corrupted)
        fault_types[fault_name] = fault_types.get(fault_name, 0) + 1

    eval_df = pd.DataFrame(clean_eval_rows + fault_eval_rows)[FEATURE_NAMES]
    y_anom_true = np.array([0] * len(clean_eval_rows) + [1] * len(fault_eval_rows), dtype=int)
    eval_scaled = scaler.transform(eval_df)
    iso_raw_pred = (iso.predict(eval_scaled) == -1).astype(int)
    iso_decisions = iso.decision_function(eval_scaled)
    iso_anom_scores = np.clip((0.02 - iso_decisions) / 0.24, 0.0, 1.0)

    iso_precision = float(precision_score(y_anom_true, iso_raw_pred, zero_division=0))
    iso_recall = float(recall_score(y_anom_true, iso_raw_pred, zero_division=0))
    iso_f1 = float(f1_score(y_anom_true, iso_raw_pred, zero_division=0))
    iso_fpr_real = float(np.mean(iso_raw_pred[: len(clean_eval_rows)]))

    # Hybrid detector (actual inference logic: IsolationForest + Physical Consistency Rules)
    hybrid_pred_list = []
    for idx, row_dict in enumerate(clean_eval_rows + fault_eval_rows):
        _, rule_pen = check_physical_consistency(row_dict)
        flagged = bool(rule_pen >= 0.70 or (iso_raw_pred[idx] == 1 and iso_anom_scores[idx] >= 0.50))
        hybrid_pred_list.append(1 if flagged else 0)
    hybrid_pred = np.array(hybrid_pred_list, dtype=int)
    hyb_precision = float(precision_score(y_anom_true, hybrid_pred, zero_division=0))
    hyb_recall = float(recall_score(y_anom_true, hybrid_pred, zero_division=0))
    hyb_f1 = float(f1_score(y_anom_true, hybrid_pred, zero_division=0))
    hyb_fpr_real = float(np.mean(hybrid_pred[: len(clean_eval_rows)]))

    # Save artifacts
    joblib.dump(clf, ARTIFACTS_DIR / "severity_classifier.joblib")
    joblib.dump(reg, ARTIFACTS_DIR / "risk_regressor.joblib")
    joblib.dump(iso, ARTIFACTS_DIR / "anomaly_detector.joblib")
    joblib.dump(scaler, ARTIFACTS_DIR / "anomaly_scaler.joblib")

    feature_importances = {
        name: round(float(imp), 4)
        for name, imp in sorted(zip(FEATURE_NAMES, clf.feature_importances_), key=lambda kv: kv[1], reverse=True)
    }

    metrics: Dict[str, Any] = {
        "model_version": MODEL_VERSION,
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "dataset": {
            "total_samples": n_samples,
            "train_samples": int(len(X_train)),
            "test_samples": int(len(X_test)),
            "features": FEATURE_NAMES,
            "tier_distribution": {
                SEVERITY_TIERS[i]: int(np.sum(y_tier == i)) for i in range(len(SEVERITY_TIERS))
            },
        },
        "model_a_severity_classifier": {
            "algorithm": "RandomForestClassifier (220 trees, balanced)",
            "accuracy": round(acc, 4),
            "macro_f1": round(macro_f1, 4),
            "weighted_f1": round(weighted_f1, 4),
            "confusion_matrix_labels": SEVERITY_TIERS,
            "confusion_matrix": cm,
            "per_class_f1": {tier: round(float(report[tier]["f1-score"]), 4) for tier in SEVERITY_TIERS},
            "feature_importances": feature_importances,
        },
        "model_a_risk_regressor": {
            "algorithm": "GradientBoostingRegressor (220 trees, depth 4)",
            "r2": round(r2, 4),
            "mae_points": round(mae, 3),
            "rmse_points": round(rmse, 3),
        },
        "model_b_isolation_forest_raw": {
            "algorithm": "StandardScaler + IsolationForest (240 trees, contamination=0.02)",
            "clean_eval_samples": len(clean_eval_rows),
            "injected_fault_samples": len(fault_eval_rows),
            "fault_breakdown": fault_types,
            "precision": round(iso_precision, 4),
            "recall": round(iso_recall, 4),
            "f1": round(iso_f1, 4),
            "false_positive_rate_on_real_weather": round(iso_fpr_real, 4),
        },
        "model_b_hybrid_false_alarm_detector": {
            "algorithm": "IsolationForest + Physics Cross-Sensor Consistency Rules (+ Spatial Neighbor Check at runtime)",
            "clean_eval_samples": len(clean_eval_rows),
            "injected_fault_samples": len(fault_eval_rows),
            "precision": round(hyb_precision, 4),
            "recall": round(hyb_recall, 4),
            "f1": round(hyb_f1, 4),
            "false_positive_rate_on_real_weather": round(hyb_fpr_real, 4),
        },
    }

    (ARTIFACTS_DIR / "metrics.json").write_text(json.dumps(metrics, indent=2), encoding="utf-8")
    return metrics


if __name__ == "__main__":
    summary = train_and_save()
    print("=== PrakritiOps ML Engine Training Complete ===")
    print(f"Severity Classifier Accuracy : {summary['model_a_severity_classifier']['accuracy']:.4f}")
    print(f"Severity Classifier Macro F1 : {summary['model_a_severity_classifier']['macro_f1']:.4f}")
    print(f"Risk Score Regressor R²      : {summary['model_a_risk_regressor']['r2']:.4f}")
    print(f"Risk Score Regressor MAE     : {summary['model_a_risk_regressor']['mae_points']:.2f} pts")
    print(f"IsolationForest Raw P/R/F1   : {summary['model_b_isolation_forest_raw']['precision']:.3f} / {summary['model_b_isolation_forest_raw']['recall']:.3f} / {summary['model_b_isolation_forest_raw']['f1']:.3f}")
    print(f"Hybrid False-Alarm P/R/F1    : {summary['model_b_hybrid_false_alarm_detector']['precision']:.3f} / {summary['model_b_hybrid_false_alarm_detector']['recall']:.3f} / {summary['model_b_hybrid_false_alarm_detector']['f1']:.3f}")
    print(f"Hybrid FPR (real weather)    : {summary['model_b_hybrid_false_alarm_detector']['false_positive_rate_on_real_weather']:.4f}")
    print(f"Saved artifacts to: {ARTIFACTS_DIR}")
