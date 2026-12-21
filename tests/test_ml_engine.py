from __future__ import annotations

import sys
from pathlib import Path

ML_ENGINE = Path(__file__).resolve().parents[1] / "ml-engine"
sys.path.insert(0, str(ML_ENGINE))

from data_fetcher import fetch_region_metrics  # noqa: E402
from risk_model import predict_risk  # noqa: E402


def test_risk_model_flags_inconsistent_sensor_spike():
    result = predict_risk(
        {
            "temperature_c": 30,
            "relative_humidity_percent": 18,
            "precipitation_mm_per_hour": 200,
            "rainfall_24h_mm": 230,
            "soil_moisture_m3_m3": 0.25,
            "et0_mm_day": 3,
            "us_aqi": 50,
            "pm2_5": 15,
            "rainfall_deficit_percent": 0,
            "source_is_live": True,
        }
    )
    assert result["hazard_type"] == "FLOOD"
    assert result["severity_tier"] == "EMERGENCY"
    assert result["is_false_alarm_risk"] is True
    assert result["confidence_score"] <= 0.45


def test_extreme_but_consistent_rain_is_not_mislabelled_false_alarm():
    result = predict_risk(
        {
            "temperature_c": 27,
            "relative_humidity_percent": 92,
            "precipitation_mm_per_hour": 85,
            "rainfall_24h_mm": 140,
            "soil_moisture_m3_m3": 0.4,
            "et0_mm_day": 2,
            "us_aqi": 60,
            "pm2_5": 25,
            "rainfall_deficit_percent": 0,
            "source_is_live": True,
        }
    )
    assert result["severity_tier"] == "EMERGENCY"
    assert result["is_false_alarm_risk"] is False


def test_data_fetcher_parses_successful_open_meteo_sources():
    import httpx

    class FixtureClient:
        def get(self, url, **kwargs):
            if "air-quality" in url:
                body = {"current": {"us_aqi": 240, "pm2_5": 76, "pm10": 110}}
            else:
                body = {
                    "current": {
                        "temperature_2m": 43,
                        "relative_humidity_2m": 28,
                        "precipitation": 2,
                        "rain": 1,
                        "wind_speed_10m": 12,
                    },
                    "daily": {
                        "precipitation_sum": [18],
                        "et0_fao_evapotranspiration": [6.2],
                    },
                    "hourly": {"soil_moisture_0_to_7cm": [0.12]},
                }
            return httpx.Response(
                200,
                json=body,
                request=httpx.Request("GET", url),
            )

    result = fetch_region_metrics("delhi", client=FixtureClient())
    assert result["temperature_c"] == 43
    assert result["us_aqi"] == 240
    assert result["soil_moisture_m3_m3"] == 0.12
    assert result["source_is_live"] is True
    assert result["data_completeness"] == 1
    assert result["data_warnings"] == []


def test_data_fetcher_marks_failed_upstream_as_offline_fallback():
    class FailingClient:
        def get(self, *args, **kwargs):
            import httpx

            request = httpx.Request("GET", args[0])
            raise httpx.ConnectError("offline", request=request)

    result = fetch_region_metrics("delhi", client=FailingClient())
    assert result["data_source"] == "offline_fallback"
    assert result["source_is_live"] is False
    assert len(result["data_warnings"]) == 2
