"""Automated test suite for PrakritiOps ML Risk & False-Alarm Engine."""

from __future__ import annotations

import sys
from pathlib import Path
from unittest.mock import patch

import httpx
import pytest
from fastapi.testclient import TestClient

ML_ENGINE_DIR = Path(__file__).resolve().parents[1]
if str(ML_ENGINE_DIR) not in sys.path:
    sys.path.insert(0, str(ML_ENGINE_DIR))

import data_fetcher  # noqa: E402
import service  # noqa: E402
from config import MONITORING_WARDS  # noqa: E402
from schemas import HazardSignal  # noqa: E402


def test_real_heatwave_flagged_emergency_not_false_alarm():
    res = service.simulate_scenario("delhi_heatwave")
    signal = HazardSignal(**res)
    assert signal.hazard_type in ("HEATWAVE", "MULTI_HAZARD")
    assert signal.severity_tier in ("High", "Critical")
    assert signal.routing_tier == "EMERGENCY"
    assert signal.risk_score >= 70.0
    assert signal.is_false_alarm_risk is False
    assert signal.false_alarm_warning is False
    assert signal.confidence_score >= 0.55
    assert signal.recommended_action == "HITL_APPROVE_EMERGENCY"


def test_real_flash_flood_flagged_emergency_not_false_alarm():
    res = service.simulate_scenario("delhi_flash_flood")
    signal = HazardSignal(**res)
    assert signal.hazard_type == "FLASH_FLOOD"
    assert signal.severity_tier == "Critical"
    assert signal.routing_tier == "EMERGENCY"
    assert signal.risk_score >= 75.0
    assert signal.is_false_alarm_risk is False
    assert signal.confidence_score >= 0.55


def test_real_aqi_spike_flagged_emergency():
    res = service.simulate_scenario("delhi_aqi_spike")
    signal = HazardSignal(**res)
    assert signal.hazard_type == "AIR_QUALITY"
    assert signal.severity_tier in ("High", "Critical")
    assert signal.routing_tier == "EMERGENCY"
    assert signal.is_false_alarm_risk is False


def test_real_maharashtra_drought_flagged_emergency():
    res = service.simulate_scenario("maharashtra_drought")
    signal = HazardSignal(**res)
    assert signal.hazard_type in ("DROUGHT_WATER_SCARCITY", "MULTI_HAZARD")
    assert signal.severity_tier in ("High", "Critical")
    assert signal.routing_tier == "EMERGENCY"
    assert signal.hazard_breakdown.drought >= 70.0
    assert signal.is_false_alarm_risk is False


def test_broken_rain_sensor_caught_as_false_alarm():
    res = service.simulate_scenario("false_alarm_rain_spike")
    signal = HazardSignal(**res)
    assert signal.is_false_alarm_risk is True
    assert signal.false_alarm_warning is True
    assert signal.confidence_score <= 0.36
    assert signal.routing_tier == "EMERGENCY"  # Must pause for human rejection
    assert signal.recommended_action == "HITL_REVIEW_POSSIBLE_FALSE_ALARM"
    assert len(signal.anomaly_reasons) >= 1
    assert any("rain" in r.lower() or "humidity" in r.lower() for r in signal.anomaly_reasons)


def test_broken_aqi_sensor_caught_as_false_alarm():
    res = service.simulate_scenario("false_alarm_aqi_glitch")
    signal = HazardSignal(**res)
    assert signal.is_false_alarm_risk is True
    assert signal.false_alarm_warning is True
    assert signal.confidence_score <= 0.36
    assert signal.recommended_action == "HITL_REVIEW_POSSIBLE_FALSE_ALARM"
    assert any("pm2.5" in r.lower() or "aqi" in r.lower() for r in signal.anomaly_reasons)


def test_normal_day_auto_publishes_routine():
    res = service.simulate_scenario("normal_day")
    signal = HazardSignal(**res)
    assert signal.severity_tier == "Low"
    assert signal.hazard_type == "NORMAL"
    assert signal.routing_tier == "ROUTINE"
    assert signal.is_false_alarm_risk is False
    assert signal.recommended_action == "AUTO_PUBLISH"


def test_spatial_neighbor_cross_check_catches_isolated_spike():
    calm_base = {
        "temperature_c": 29.0,
        "humidity_pct": 65.0,
        "rainfall_rate_mm_hr": 0.0,
        "precipitation_24h_mm": 0.0,
        "cloud_cover_pct": 55.0,
        "surface_pressure_hpa": 1008.0,
        "wind_speed_kmh": 12.0,
        "aqi": 95.0,
        "pm2_5": 35.0,
        "pm10": 68.0,
        "soil_moisture": 0.25,
        "evapotranspiration_mm": 4.2,
        "rainfall_deficit_pct": 18.0,
    }
    outlier_ward = {
        "location": "Delhi NCR - Isolated Sensor Ward",
        "region": "delhi",
        "raw_metrics": {**calm_base, "rainfall_rate_mm_hr": 45.0, "precipitation_24h_mm": 55.0, "cloud_cover_pct": 60.0},
    }
    batch = [
        {"location": "Neighbor A", "region": "delhi", "raw_metrics": dict(calm_base)},
        {"location": "Neighbor B", "region": "delhi", "raw_metrics": dict(calm_base)},
        {"location": "Neighbor C", "region": "delhi", "raw_metrics": dict(calm_base)},
        outlier_ward,
    ]
    results = service.predict_batch(batch)
    outlier_sig = results[-1]
    assert outlier_sig["is_false_alarm_risk"] is True
    assert any("neighbor" in r.lower() or "isolated" in r.lower() for r in outlier_sig["anomaly_reasons"])


def test_flat_alias_dict_input_supported():
    res = service.predict_risk(
        {
            "location": "Custom Ward Test",
            "temperature": 45.5,
            "humidity": 20.0,
            "rainfall": 0.0,
            "pm25": 90.0,
            "pm10": 185.0,
        }
    )
    signal = HazardSignal(**res)
    assert signal.location == "Custom Ward Test"
    assert signal.hazard_type in ("HEATWAVE", "MULTI_HAZARD")
    assert signal.risk_score >= 65.0


def test_india_naqi_calculation():
    assert data_fetcher.compute_india_naqi(pm2_5=25.0, pm10=40.0) <= 50.0
    assert 200.0 <= data_fetcher.compute_india_naqi(pm2_5=105.0, pm10=210.0) <= 300.0
    assert data_fetcher.compute_india_naqi(pm2_5=280.0, pm10=460.0) >= 400.0


def test_fetcher_graceful_fallback_when_offline():
    ward = MONITORING_WARDS[0]
    with patch.object(httpx.Client, "get", side_effect=httpx.ConnectError("offline")):
        snap = data_fetcher.fetch_ward_data(ward)
    assert snap["ward_id"] == ward.ward_id
    assert snap["raw_metrics"]["data_source"] == "fallback_synthetic"
    # Fallback snapshot must still score cleanly
    sig = HazardSignal(**service.predict_risk(snap))
    assert 0.0 <= sig.risk_score <= 100.0


def test_fastapi_endpoints():
    client = TestClient(service.app)

    r_health = client.get("/health")
    assert r_health.status_code == 200
    assert r_health.json()["status"] == "ok"

    r_regions = client.get("/regions")
    assert r_regions.status_code == 200
    assert len(r_regions.json()["wards"]) == 15
    assert "mumbai" in r_regions.json()["regions"]

    r_scenarios = client.get("/scenarios")
    assert r_scenarios.status_code == 200
    assert "false_alarm_rain_spike" in r_scenarios.json()["scenarios"]

    r_sim = client.get("/simulate/false_alarm_rain_spike")
    assert r_sim.status_code == 200
    assert r_sim.json()["is_false_alarm_risk"] is True

    r_bad = client.get("/simulate/does_not_exist")
    assert r_bad.status_code == 404

    r_pred = client.post(
        "/predict",
        json={
            "location": "API Smoke Ward",
            "region": "delhi",
            "raw_metrics": {"temperature_c": 44.5, "humidity_pct": 22.0, "aqi": 210.0},
        },
    )
    assert r_pred.status_code == 200
    assert r_pred.json()["severity_tier"] in ("High", "Critical")

    r_metrics = client.get("/model/metrics")
    assert r_metrics.status_code == 200
    assert r_metrics.json()["model_a_severity_classifier"]["accuracy"] >= 0.85


def test_unknown_region_raises():
    with pytest.raises(ValueError):
        data_fetcher.fetch_region_data(region="atlantis")


def test_kaggle_heatwave_model_integrated():
    from kaggle_models import KaggleHeatwaveAdapter

    adapter = KaggleHeatwaveAdapter()
    assert adapter.is_available is True

    hot = service.simulate_scenario("delhi_heatwave")
    assert "kaggle_heatwave_prob" in hot["raw_metrics"]
    assert hot["raw_metrics"]["kaggle_heatwave_prob"] >= 0.7

    normal = service.simulate_scenario("normal_day")
    assert "kaggle_heatwave_prob" in normal["raw_metrics"]
    assert normal["raw_metrics"]["kaggle_heatwave_prob"] <= 0.1

    # Edge cases: None, NaN, extreme temps, invalid date must never crash
    for weird in (
        {},
        {"temperature_c": None, "humidity_pct": None, "shortwave_radiation_wm2": None},
        {"temperature_c": 45.0, "shortwave_radiation_wm2": float("nan")},
        {"temperature_c": -243.04, "humidity_pct": 50.0},
        {"observed_at": "not-a-date"},
    ):
        val = adapter.predict_heatwave_prob(weird)
        assert val is not None and 0.0 <= val <= 1.0

