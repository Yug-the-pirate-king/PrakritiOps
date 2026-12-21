"""Live Weather, Soil Moisture & Air Quality Data Fetcher for PrakritiOps.

Sources (free, no API key required):
- Open-Meteo Weather Forecast API (temperature, humidity, apparent temperature,
  precipitation/rain, cloud cover, surface pressure, wind, soil moisture, ET0,
  and 14-day rainfall history for drought/deficit calculation).
- Open-Meteo Air Quality API (PM2.5, PM10, NO2, O3, dust, US/EU AQI).
- Optional OpenAQ v3 integration when OPENAQ_API_KEY is present in the environment.

Falls back gracefully to clearly tagged baseline snapshots if upstream APIs are
unreachable (e.g., offline hackathon venue Wi-Fi).
"""

from __future__ import annotations

import logging
import os
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

import httpx

try:
    from .config import (
        DEFAULT_TIMEOUT_SECONDS,
        FALLBACK_BASELINES,
        MONITORING_WARDS,
        OPENAQ_V3_LOCATIONS_URL,
        OPEN_METEO_AIR_QUALITY_URL,
        OPEN_METEO_WEATHER_URL,
        MonitoringWard,
    )
except ImportError:
    from config import (  # type: ignore[no-redef]
        DEFAULT_TIMEOUT_SECONDS,
        FALLBACK_BASELINES,
        MONITORING_WARDS,
        OPENAQ_V3_LOCATIONS_URL,
        OPEN_METEO_AIR_QUALITY_URL,
        OPEN_METEO_WEATHER_URL,
        MonitoringWard,
    )

logger = logging.getLogger(__name__)


def _linear_sub_index(value: float, breakpoints: List[Tuple[float, float, float, float]]) -> float:
    """Compute piecewise-linear CPCB/NAQI sub-index."""
    if value < 0:
        return 0.0
    for c_low, c_high, i_low, i_high in breakpoints:
        if c_low <= value <= c_high:
            return i_low + (value - c_low) * (i_high - i_low) / (c_high - c_low)
    return 500.0


def compute_india_naqi(
    pm2_5: Optional[float] = None,
    pm10: Optional[float] = None,
    nitrogen_dioxide: Optional[float] = None,
    ozone: Optional[float] = None,
    fallback_us_aqi: Optional[float] = None,
) -> float:
    """Compute approximate India CPCB National Air Quality Index (NAQI).

    Breakpoints follow CPCB standards (µg/m³ for PM2.5, PM10, NO2, O3).
    Falls back to Open-Meteo US AQI when particulate values are missing.
    """
    sub_indices: List[float] = []

    if pm2_5 is not None:
        sub_indices.append(
            _linear_sub_index(
                pm2_5,
                [
                    (0, 30, 0, 50),
                    (30, 60, 51, 100),
                    (60, 90, 101, 200),
                    (90, 120, 201, 300),
                    (120, 250, 301, 400),
                    (250, 500, 401, 500),
                ],
            )
        )

    if pm10 is not None:
        sub_indices.append(
            _linear_sub_index(
                pm10,
                [
                    (0, 50, 0, 50),
                    (50, 100, 51, 100),
                    (100, 250, 101, 200),
                    (250, 350, 201, 300),
                    (350, 430, 301, 400),
                    (430, 600, 401, 500),
                ],
            )
        )

    if nitrogen_dioxide is not None:
        sub_indices.append(
            _linear_sub_index(
                nitrogen_dioxide,
                [
                    (0, 40, 0, 50),
                    (40, 80, 51, 100),
                    (80, 180, 101, 200),
                    (180, 280, 201, 300),
                    (280, 400, 301, 400),
                    (400, 600, 401, 500),
                ],
            )
        )

    if ozone is not None:
        sub_indices.append(
            _linear_sub_index(
                ozone,
                [
                    (0, 50, 0, 50),
                    (50, 100, 51, 100),
                    (100, 168, 101, 200),
                    (168, 208, 201, 300),
                    (208, 748, 301, 400),
                    (748, 1000, 401, 500),
                ],
            )
        )

    if sub_indices:
        return round(max(sub_indices), 1)
    if fallback_us_aqi is not None:
        return round(float(fallback_us_aqi), 1)
    return 100.0


def compute_heat_index_c(temperature_c: float, humidity_pct: float) -> float:
    """Compute approximate Rothfusz heat index (°C) when temp >= 27°C."""
    if temperature_c < 27.0:
        return round(temperature_c, 1)
    # Convert to Fahrenheit for standard NOAA Rothfusz regression
    t_f = temperature_c * 9.0 / 5.0 + 32.0
    rh = max(0.0, min(100.0, humidity_pct))
    hi_f = (
        -42.379
        + 2.04901523 * t_f
        + 10.14333127 * rh
        - 0.22475541 * t_f * rh
        - 0.00683783 * t_f * t_f
        - 0.05481717 * rh * rh
        + 0.00122874 * t_f * t_f * rh
        + 0.00085282 * t_f * rh * rh
        - 0.00000199 * t_f * t_f * rh * rh
    )
    if rh < 13.0 and 80.0 <= t_f <= 112.0:
        hi_f -= ((13.0 - rh) / 4.0) * (((17.0 - abs(t_f - 95.0)) / 17.0) ** 0.5)
    elif rh > 85.0 and 80.0 <= t_f <= 87.0:
        hi_f += ((rh - 85.0) / 10.0) * ((87.0 - t_f) / 5.0)
    hi_c = (hi_f - 32.0) * 5.0 / 9.0
    return round(max(temperature_c - 2.0, hi_c), 1)


def _last_valid(values: Optional[List[Optional[float]]], default: float) -> float:
    """Return the most recent non-null numeric value from a time series list."""
    if not values:
        return default
    for v in reversed(values):
        if v is not None:
            return float(v)
    return default


def _compute_rainfall_deficit_pct(
    daily_precip: List[Optional[float]],
    ward: MonitoringWard,
    window_days: int = 14,
) -> Tuple[float, float]:
    """Compute recent rainfall sum and deficit percentage vs IMD monthly normal.

    Returns (recent_window_rain_mm, rainfall_deficit_pct [0..100]).
    When the IMD monthly normal is very low (< 10 mm, dry winter month), the
    deficit is capped conservatively to avoid false drought alarms solely from
    normal seasonal dryness.
    """
    valid = [float(x) for x in daily_precip if x is not None]
    recent = valid[-window_days:] if len(valid) >= window_days else valid
    observed_sum = sum(recent)
    days = max(1, len(recent))

    month = datetime.now(timezone.utc).month
    monthly_normal = ward.monthly_rainfall_normals_mm.get(month, 30.0)
    expected_for_window = monthly_normal * (days / 30.0)

    if expected_for_window <= 0.1:
        return round(observed_sum, 1), 0.0

    deficit_ratio = (expected_for_window - observed_sum) / expected_for_window
    if expected_for_window < 5.0:
        # Normal dry-season dampening so winter months with healthy soil moisture
        # are not flagged as drought purely due to ~0 mm seasonal rain normals.
        deficit_ratio *= 0.25
    deficit_pct = max(0.0, min(100.0, deficit_ratio * 100.0))
    return round(observed_sum, 1), round(deficit_pct, 1)


def _extract_soil_moisture(hourly: Dict[str, Any], default: float = 0.22) -> float:
    """Average available shallow-to-root-zone soil moisture layers (m³/m³)."""
    layer_keys = [
        "soil_moisture_0_to_1cm",
        "soil_moisture_1_to_3cm",
        "soil_moisture_3_to_9cm",
        "soil_moisture_9_to_27cm",
    ]
    readings: List[float] = []
    for key in layer_keys:
        series = hourly.get(key)
        if series:
            for v in reversed(series):
                if v is not None:
                    readings.append(float(v))
                    break
    if not readings:
        return default
    return round(sum(readings) / len(readings), 4)


def _fetch_openaq_pm_override(
    client: httpx.Client,
    latitude: float,
    longitude: float,
) -> Optional[Dict[str, float]]:
    """Optionally enrich particulate data from OpenAQ v3 if OPENAQ_API_KEY is set."""
    api_key = os.getenv("OPENAQ_API_KEY", "").strip()
    if not api_key:
        return None
    try:
        resp = client.get(
            OPENAQ_V3_LOCATIONS_URL,
            params={
                "coordinates": f"{latitude:.4f},{longitude:.4f}",
                "radius": 15000,
                "limit": 3,
            },
            headers={"X-API-Key": api_key},
        )
        if resp.status_code != 200:
            return None
        results = resp.json().get("results") or []
        if not results:
            return None
        # Fetch latest values from the nearest location
        loc_id = results[0].get("id")
        if not loc_id:
            return None
        latest_resp = client.get(
            f"{OPENAQ_V3_LOCATIONS_URL}/{loc_id}/latest",
            headers={"X-API-Key": api_key},
        )
        if latest_resp.status_code != 200:
            return None
        out: Dict[str, float] = {}
        sensors = {s["id"]: s.get("parameter", {}).get("name") for s in results[0].get("sensors", [])}
        for item in latest_resp.json().get("results") or []:
            param = sensors.get(item.get("sensorsId"))
            val = item.get("value")
            if val is None or float(val) < 0:
                continue
            if param == "pm25":
                out["pm2_5"] = round(float(val), 1)
            elif param == "pm10":
                out["pm10"] = round(float(val), 1)
            elif param == "no2":
                out["nitrogen_dioxide"] = round(float(val), 1)
            elif param == "o3":
                out["ozone"] = round(float(val), 1)
        return out or None
    except Exception as exc:  # pragma: no cover - optional network enrichment
        logger.debug("OpenAQ enrichment skipped: %s", exc)
        return None


def _build_fallback_snapshot(ward: MonitoringWard, reason: str) -> Dict[str, Any]:
    """Return a clearly marked fallback snapshot when live APIs are unreachable."""
    base = dict(FALLBACK_BASELINES.get(ward.region, FALLBACK_BASELINES["delhi"]))
    base["us_aqi"] = None
    base["nitrogen_dioxide"] = None
    base["ozone"] = None
    base["data_source"] = "fallback_synthetic"
    base["fallback_reason"] = reason
    base["observed_at"] = datetime.now(timezone.utc).isoformat()
    return {
        "ward_id": ward.ward_id,
        "location": ward.location,
        "region": ward.region,
        "ward": ward.ward,
        "district": ward.district,
        "latitude": ward.latitude,
        "longitude": ward.longitude,
        "raw_metrics": base,
    }


def fetch_ward_data(
    ward: MonitoringWard,
    client: Optional[httpx.Client] = None,
    timeout: float = DEFAULT_TIMEOUT_SECONDS,
) -> Dict[str, Any]:
    """Fetch live Open-Meteo weather/soil + air quality data for one ward.

    Returns a dict matching PredictRequest schema fields so it can be passed
    straight into `risk_model.assess_location()` or `service.predict_risk()`.
    """
    own_client = client is None
    if own_client:
        client = httpx.Client(timeout=timeout)
    try:
        weather_params = {
            "latitude": ward.latitude,
            "longitude": ward.longitude,
            "timezone": "Asia/Kolkata",
            "past_days": 14,
            "forecast_days": 1,
            "current": (
                "temperature_2m,relative_humidity_2m,apparent_temperature,dew_point_2m,"
                "precipitation,rain,cloud_cover,surface_pressure,wind_speed_10m,"
                "wind_direction_10m,shortwave_radiation"
            ),
            "hourly": (
                "precipitation,rain,soil_moisture_0_to_1cm,soil_moisture_1_to_3cm,"
                "soil_moisture_3_to_9cm,soil_moisture_9_to_27cm,soil_temperature_0cm,"
                "et0_fao_evapotranspiration"
            ),
            "daily": "precipitation_sum,et0_fao_evapotranspiration,temperature_2m_max,temperature_2m_min",
        }
        aq_params = {
            "latitude": ward.latitude,
            "longitude": ward.longitude,
            "timezone": "Asia/Kolkata",
            "current": "us_aqi,european_aqi,pm10,pm2_5,nitrogen_dioxide,ozone,dust",
        }

        w_resp = client.get(OPEN_METEO_WEATHER_URL, params=weather_params)
        w_resp.raise_for_status()
        w_json = w_resp.json()

        current = w_json.get("current") or {}
        hourly = w_json.get("hourly") or {}
        daily = w_json.get("daily") or {}

        temp_c = float(current.get("temperature_2m", 32.0))
        humidity_pct = float(current.get("relative_humidity_2m", 50.0))
        apparent_c = current.get("apparent_temperature")
        heat_index_c = float(apparent_c) if apparent_c is not None else compute_heat_index_c(temp_c, humidity_pct)
        rain_rate = float(current.get("rain") or current.get("precipitation") or 0.0)
        cloud_cover_pct = float(current.get("cloud_cover", 20.0))
        pressure_hpa = float(current.get("surface_pressure", 1010.0))
        wind_speed_kmh = float(current.get("wind_speed_10m", 10.0))
        dew_point_c = current.get("dew_point_2m")
        wind_dir_deg = current.get("wind_direction_10m")
        srad_wm2 = current.get("shortwave_radiation")
        soil_temp_c = _last_valid(hourly.get("soil_temperature_0cm"), default=temp_c + 1.5)
        daily_tmax = daily.get("temperature_2m_max") or []
        daily_tmin = daily.get("temperature_2m_min") or []
        temp_max_c = _last_valid(daily_tmax, default=temp_c + 2.5)
        temp_min_c = _last_valid(daily_tmin, default=temp_c - 8.5)

        # 24-hour cumulative precipitation from hourly series (or latest daily sum)
        hourly_precip = [float(x) for x in (hourly.get("precipitation") or []) if x is not None]
        if len(hourly_precip) >= 24:
            precip_24h = sum(hourly_precip[-24:])
        else:
            daily_p = [x for x in (daily.get("precipitation_sum") or []) if x is not None]
            precip_24h = float(daily_p[-1]) if daily_p else rain_rate

        soil_moisture = _extract_soil_moisture(hourly, default=0.18 if ward.region == "maharashtra" else 0.22)
        daily_et0 = daily.get("et0_fao_evapotranspiration") or []
        et0_mm = _last_valid(daily_et0, default=5.0 if ward.region == "maharashtra" else 4.2)

        # Exclude future forecast day when computing past 14-day rainfall deficit
        daily_precip = daily.get("precipitation_sum") or []
        past_daily_precip = daily_precip[:-1] if len(daily_precip) > 1 else daily_precip
        recent_rain_14d_mm, rainfall_deficit_pct = _compute_rainfall_deficit_pct(past_daily_precip, ward)

        # Air Quality (Open-Meteo primary, OpenAQ optional enrichment)
        data_source = "open-meteo"
        pm2_5 = 35.0 if ward.region == "maharashtra" else 85.0
        pm10 = 70.0 if ward.region == "maharashtra" else 160.0
        no2: Optional[float] = None
        ozone: Optional[float] = None
        us_aqi: Optional[float] = None
        try:
            aq_resp = client.get(OPEN_METEO_AIR_QUALITY_URL, params=aq_params)
            if aq_resp.status_code == 200:
                aq_cur = aq_resp.json().get("current") or {}
                if aq_cur.get("pm2_5") is not None:
                    pm2_5 = float(aq_cur["pm2_5"])
                if aq_cur.get("pm10") is not None:
                    pm10 = float(aq_cur["pm10"])
                if aq_cur.get("nitrogen_dioxide") is not None:
                    no2 = float(aq_cur["nitrogen_dioxide"])
                if aq_cur.get("ozone") is not None:
                    ozone = float(aq_cur["ozone"])
                if aq_cur.get("us_aqi") is not None:
                    us_aqi = float(aq_cur["us_aqi"])
        except Exception as aq_exc:
            logger.warning("Open-Meteo Air Quality fetch failed for %s: %s", ward.ward_id, aq_exc)

        openaq_vals = _fetch_openaq_pm_override(client, ward.latitude, ward.longitude)
        if openaq_vals:
            pm2_5 = openaq_vals.get("pm2_5", pm2_5)
            pm10 = openaq_vals.get("pm10", pm10)
            no2 = openaq_vals.get("nitrogen_dioxide", no2)
            ozone = openaq_vals.get("ozone", ozone)
            data_source = "open-meteo+openaq"

        india_naqi = compute_india_naqi(
            pm2_5=pm2_5,
            pm10=pm10,
            nitrogen_dioxide=no2,
            ozone=ozone,
            fallback_us_aqi=us_aqi,
        )

        raw_metrics: Dict[str, Any] = {
            "temperature_c": round(temp_c, 1),
            "humidity_pct": round(humidity_pct, 1),
            "heat_index_c": round(heat_index_c, 1),
            "rainfall_rate_mm_hr": round(rain_rate, 2),
            "precipitation_24h_mm": round(precip_24h, 2),
            "recent_rain_14d_mm": round(recent_rain_14d_mm, 1),
            "cloud_cover_pct": round(cloud_cover_pct, 1),
            "surface_pressure_hpa": round(pressure_hpa, 1),
            "wind_speed_kmh": round(wind_speed_kmh, 1),
            "wind_direction_deg": round(float(wind_dir_deg), 1) if wind_dir_deg is not None else None,
            "dew_point_c": round(float(dew_point_c), 1) if dew_point_c is not None else None,
            "shortwave_radiation_wm2": round(float(srad_wm2), 1) if srad_wm2 is not None else None,
            "soil_temperature_c": round(float(soil_temp_c), 1),
            "temperature_max_c": round(float(temp_max_c), 1),
            "temperature_min_c": round(float(temp_min_c), 1),
            "aqi": india_naqi,
            "us_aqi": round(us_aqi, 1) if us_aqi is not None else None,
            "pm2_5": round(pm2_5, 1),
            "pm10": round(pm10, 1),
            "nitrogen_dioxide": round(no2, 1) if no2 is not None else None,
            "ozone": round(ozone, 1) if ozone is not None else None,
            "soil_moisture": soil_moisture,
            "evapotranspiration_mm": round(et0_mm, 2),
            "rainfall_deficit_pct": rainfall_deficit_pct,
            "data_source": data_source,
            "observed_at": current.get("time") or datetime.now(timezone.utc).isoformat(),
        }

        return {
            "ward_id": ward.ward_id,
            "location": ward.location,
            "region": ward.region,
            "ward": ward.ward,
            "district": ward.district,
            "latitude": ward.latitude,
            "longitude": ward.longitude,
            "raw_metrics": raw_metrics,
        }

    except Exception as exc:
        logger.warning("Live fetch failed for %s (%s); using fallback snapshot.", ward.ward_id, exc)
        return _build_fallback_snapshot(ward, reason=str(exc))
    finally:
        if own_client:
            client.close()


def fetch_region_data(
    region: Optional[str] = None,
    timeout: float = DEFAULT_TIMEOUT_SECONDS,
) -> List[Dict[str, Any]]:
    """Fetch live environmental readings for all wards in a region (or both regions).

    Args:
        region: Optional filter: "delhi", "maharashtra", or None for all wards.
        timeout: Per-request HTTP timeout in seconds.
    """
    if region:
        region_norm = region.strip().lower()
        wards = [w for w in MONITORING_WARDS if w.region == region_norm]
        if not wards:
            raise ValueError(f"Unknown region '{region}'. Valid options: 'delhi', 'maharashtra'.")
    else:
        wards = list(MONITORING_WARDS)

    results: List[Dict[str, Any]] = []
    with httpx.Client(timeout=timeout) as client:
        for ward in wards:
            results.append(fetch_ward_data(ward, client=client, timeout=timeout))
    return results
