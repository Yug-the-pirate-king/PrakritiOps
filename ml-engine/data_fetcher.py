"""Keyless Open-Meteo weather, soil, and air-quality data ingestion."""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from typing import Any

import httpx

REGIONS: dict[str, dict[str, Any]] = {
    "delhi": {"name": "Delhi NCR", "latitude": 28.6139, "longitude": 77.2090},
    "north_maharashtra": {
        "name": "Jalgaon, North Maharashtra",
        "latitude": 21.0077,
        "longitude": 75.5626,
    },
}

_FALLBACK_METRICS: dict[str, Any] = {
    "temperature_c": 32.0,
    "relative_humidity_percent": 45.0,
    "precipitation_mm_per_hour": 0.0,
    "rainfall_24h_mm": 0.0,
    "soil_moisture_m3_m3": 0.22,
    "et0_mm_day": 4.0,
    "us_aqi": 80.0,
    "pm2_5": 30.0,
    "pm10": 55.0,
    "rainfall_deficit_percent": 0.0,
}


def _first(mapping: dict[str, Any], *keys: str, default: float) -> float:
    for key in keys:
        value = mapping.get(key)
        if isinstance(value, list):
            value = next((item for item in value if item is not None), None)
        if value is not None:
            try:
                return float(value)
            except (TypeError, ValueError):
                continue
    return default


def _fetch_weather(
    client: Any, coords: dict[str, Any], fallback: dict[str, Any]
) -> tuple[dict[str, Any], str | None]:
    try:
        response = client.get(
            "https://api.open-meteo.com/v1/forecast",
            params={
                **coords,
                "current": (
                    "temperature_2m,relative_humidity_2m,precipitation,rain,wind_speed_10m"
                ),
                "hourly": "soil_moisture_0_to_7cm",
                "daily": "precipitation_sum,et0_fao_evapotranspiration",
                "forecast_days": 2,
            },
        )
        response.raise_for_status()
        body = response.json()
        current = body.get("current") or {}
        daily = body.get("daily") or {}
        hourly = body.get("hourly") or {}
        return (
            {
                "temperature_c": _first(
                    current, "temperature_2m", default=fallback["temperature_c"]
                ),
                "relative_humidity_percent": _first(
                    current,
                    "relative_humidity_2m",
                    default=fallback["relative_humidity_percent"],
                ),
                "precipitation_mm_per_hour": _first(
                    current,
                    "precipitation",
                    "rain",
                    default=fallback["precipitation_mm_per_hour"],
                ),
                "rainfall_24h_mm": _first(
                    daily, "precipitation_sum", default=fallback["rainfall_24h_mm"]
                ),
                "soil_moisture_m3_m3": _first(
                    hourly,
                    "soil_moisture_0_to_7cm",
                    default=fallback["soil_moisture_m3_m3"],
                ),
                "et0_mm_day": _first(
                    daily,
                    "et0_fao_evapotranspiration",
                    default=fallback["et0_mm_day"],
                ),
                "wind_speed_kmh": _first(current, "wind_speed_10m", default=0.0),
            },
            None,
        )
    except (httpx.HTTPError, ValueError, TypeError, AttributeError) as exc:
        return {}, f"Weather/soil source unavailable: {type(exc).__name__}"


def _fetch_air_quality(
    client: Any, coords: dict[str, Any], fallback: dict[str, Any]
) -> tuple[dict[str, Any], str | None]:
    try:
        response = client.get(
            "https://air-quality-api.open-meteo.com/v1/air-quality",
            params={
                **coords,
                "current": "us_aqi,pm2_5,pm10",
                "forecast_days": 1,
            },
        )
        response.raise_for_status()
        current = response.json().get("current") or {}
        return (
            {
                "us_aqi": _first(current, "us_aqi", default=fallback["us_aqi"]),
                "pm2_5": _first(current, "pm2_5", default=fallback["pm2_5"]),
                "pm10": _first(current, "pm10", default=fallback["pm10"]),
            },
            None,
        )
    except (httpx.HTTPError, ValueError, TypeError, AttributeError) as exc:
        return {}, f"Air-quality source unavailable: {type(exc).__name__}"


def fetch_region_metrics(
    region: str,
    client: httpx.Client | None = None,
) -> dict[str, Any]:
    """Fetch current values and return explicit source/provenance metadata.

    Missing upstream values use clearly marked neutral fallback values; they are
    never presented as live observations.
    """
    if region not in REGIONS:
        raise ValueError(f"Unsupported region: {region}")
    location = REGIONS[region]
    own_client = client is None
    client = client or httpx.Client(timeout=1.8)
    metrics = dict(_FALLBACK_METRICS)
    warnings: list[str] = []
    successful_sources: list[str] = []
    coords = {
        "latitude": location["latitude"],
        "longitude": location["longitude"],
        "timezone": "Asia/Kolkata",
    }
    try:
        # Both public APIs are independent; parallel requests keep the live
        # cycle responsive while each source still has a short hard timeout.
        with ThreadPoolExecutor(max_workers=2) as executor:
            weather_future = executor.submit(_fetch_weather, client, coords, metrics)
            air_future = executor.submit(_fetch_air_quality, client, coords, metrics)
            weather_values, weather_warning = weather_future.result()
            air_values, air_warning = air_future.result()
        metrics.update(weather_values)
        metrics.update(air_values)
        if weather_warning:
            warnings.append(weather_warning)
        else:
            successful_sources.append("open-meteo-forecast")
        if air_warning:
            warnings.append(air_warning)
        else:
            successful_sources.append("open-meteo-air-quality")
    finally:
        if own_client:
            client.close()

    if region == "north_maharashtra":
        expected_dryness = max(0.0, (0.25 - metrics["soil_moisture_m3_m3"]) * 300.0)
        rainfall_deficit = min(
            100.0,
            max(0.0, expected_dryness - min(metrics["rainfall_24h_mm"] * 1.5, 40.0)),
        )
        metrics["rainfall_deficit_percent"] = round(rainfall_deficit, 1)
    else:
        metrics["rainfall_deficit_percent"] = 0.0

    metrics["region"] = region
    metrics["location"] = location["name"]
    metrics["latitude"] = location["latitude"]
    metrics["longitude"] = location["longitude"]
    metrics["data_source"] = (
        "+".join(successful_sources) if successful_sources else "offline_fallback"
    )
    metrics["source_is_live"] = bool(successful_sources)
    metrics["data_completeness"] = len(successful_sources) / 2
    metrics["data_warnings"] = warnings
    return metrics
