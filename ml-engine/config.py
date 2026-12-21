"""Configuration for PrakritiOps ML Risk & False-Alarm Engine.

Defines hyperlocal monitoring wards across the target demo regions:
1. Mumbai Metropolitan Region (Main City — Monsoon Flash Floods, Coastal Heat/Humidity, AQI)
2. Delhi / North India (Heatwaves, Flash Floods, Air Quality spikes)
3. North Maharashtra — Nashik & Jalgaon (Drought, Water Scarcity, Heat)

Also contains IMD / CPCB / NDMA seasonal rainfall baselines and thresholds.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Dict, List


@dataclass(frozen=True)
class MonitoringWard:
    """Represents a hyperlocal monitoring ward/station."""

    ward_id: str
    location: str
    region: str  # "mumbai" | "delhi" | "maharashtra"
    ward: str
    district: str
    latitude: float
    longitude: float
    # Monthly average rainfall (mm) baseline from IMD climatological normals
    monthly_rainfall_normals_mm: Dict[int, float]


# IMD approximate monthly rainfall normals (mm)
MUMBAI_MONTHLY_RAIN_NORMALS_MM: Dict[int, float] = {
    1: 1.0,
    2: 1.0,
    3: 0.5,
    4: 1.0,
    5: 18.0,
    6: 523.0,
    7: 840.0,
    8: 585.0,
    9: 341.0,
    10: 89.0,
    11: 19.0,
    12: 4.0,
}

DELHI_MONTHLY_RAIN_NORMALS_MM: Dict[int, float] = {
    1: 19.0,
    2: 22.0,
    3: 17.0,
    4: 13.0,
    5: 31.0,
    6: 74.0,
    7: 210.0,
    8: 233.0,
    9: 123.0,
    10: 15.0,
    11: 5.0,
    12: 9.0,
}

NASHIK_MONTHLY_RAIN_NORMALS_MM: Dict[int, float] = {
    1: 3.0,
    2: 1.0,
    3: 2.0,
    4: 5.0,
    5: 19.0,
    6: 138.0,
    7: 263.0,
    8: 192.0,
    9: 158.0,
    10: 66.0,
    11: 19.0,
    12: 4.0,
}

JALGAON_MONTHLY_RAIN_NORMALS_MM: Dict[int, float] = {
    1: 6.0,
    2: 2.0,
    3: 4.0,
    4: 3.0,
    5: 12.0,
    6: 128.0,
    7: 224.0,
    8: 179.0,
    9: 138.0,
    10: 42.0,
    11: 15.0,
    12: 5.0,
}

MONITORING_WARDS: List[MonitoringWard] = [
    # --- Mumbai (Main City) ---
    MonitoringWard(
        ward_id="MUM-DADAR",
        location="Mumbai - Dadar / Hindmata (Central Mumbai)",
        region="mumbai",
        ward="Dadar / Hindmata",
        district="Mumbai City",
        latitude=19.0178,
        longitude=72.8478,
        monthly_rainfall_normals_mm=MUMBAI_MONTHLY_RAIN_NORMALS_MM,
    ),
    MonitoringWard(
        ward_id="MUM-ANDHERI",
        location="Mumbai - Andheri Subway (Western Suburbs)",
        region="mumbai",
        ward="Andheri West",
        district="Mumbai Suburban",
        latitude=19.1197,
        longitude=72.8464,
        monthly_rainfall_normals_mm=MUMBAI_MONTHLY_RAIN_NORMALS_MM,
    ),
    MonitoringWard(
        ward_id="MUM-COLABA",
        location="Mumbai - Colaba (South Mumbai)",
        region="mumbai",
        ward="Colaba",
        district="Mumbai City",
        latitude=18.9067,
        longitude=72.8147,
        monthly_rainfall_normals_mm=MUMBAI_MONTHLY_RAIN_NORMALS_MM,
    ),
    MonitoringWard(
        ward_id="MUM-BKC",
        location="Mumbai - Bandra Kurla Complex",
        region="mumbai",
        ward="Bandra East (BKC)",
        district="Mumbai Suburban",
        latitude=19.0653,
        longitude=72.8680,
        monthly_rainfall_normals_mm=MUMBAI_MONTHLY_RAIN_NORMALS_MM,
    ),
    MonitoringWard(
        ward_id="MUM-SION",
        location="Mumbai - Sion / King's Circle",
        region="mumbai",
        ward="Sion",
        district="Mumbai City",
        latitude=19.0434,
        longitude=72.8634,
        monthly_rainfall_normals_mm=MUMBAI_MONTHLY_RAIN_NORMALS_MM,
    ),
    # --- Delhi / North India ---
    MonitoringWard(
        ward_id="DL-CENTRAL",
        location="Delhi NCR - Connaught Place (Central Delhi)",
        region="delhi",
        ward="Connaught Place",
        district="Central Delhi",
        latitude=28.6315,
        longitude=77.2167,
        monthly_rainfall_normals_mm=DELHI_MONTHLY_RAIN_NORMALS_MM,
    ),
    MonitoringWard(
        ward_id="DL-EAST",
        location="Delhi NCR - Anand Vihar (East Delhi)",
        region="delhi",
        ward="Anand Vihar",
        district="East Delhi",
        latitude=28.6469,
        longitude=77.3160,
        monthly_rainfall_normals_mm=DELHI_MONTHLY_RAIN_NORMALS_MM,
    ),
    MonitoringWard(
        ward_id="DL-SOUTH",
        location="Delhi NCR - Hauz Khas (South Delhi)",
        region="delhi",
        ward="Hauz Khas",
        district="South Delhi",
        latitude=28.5494,
        longitude=77.2001,
        monthly_rainfall_normals_mm=DELHI_MONTHLY_RAIN_NORMALS_MM,
    ),
    MonitoringWard(
        ward_id="DL-NORTH",
        location="Delhi NCR - Rohini (North West Delhi)",
        region="delhi",
        ward="Rohini",
        district="North West Delhi",
        latitude=28.7495,
        longitude=77.0565,
        monthly_rainfall_normals_mm=DELHI_MONTHLY_RAIN_NORMALS_MM,
    ),
    MonitoringWard(
        ward_id="DL-WEST",
        location="Delhi NCR - Dwarka (South West Delhi)",
        region="delhi",
        ward="Dwarka",
        district="South West Delhi",
        latitude=28.5921,
        longitude=77.0460,
        monthly_rainfall_normals_mm=DELHI_MONTHLY_RAIN_NORMALS_MM,
    ),
    # --- North Maharashtra (Nashik / Jalgaon / Dhule) ---
    MonitoringWard(
        ward_id="MH-NASHIK",
        location="North Maharashtra - Nashik City",
        region="maharashtra",
        ward="Nashik Central",
        district="Nashik",
        latitude=19.9975,
        longitude=73.7898,
        monthly_rainfall_normals_mm=NASHIK_MONTHLY_RAIN_NORMALS_MM,
    ),
    MonitoringWard(
        ward_id="MH-MALEGAON",
        location="North Maharashtra - Malegaon (Nashik)",
        region="maharashtra",
        ward="Malegaon",
        district="Nashik",
        latitude=20.5579,
        longitude=74.5089,
        monthly_rainfall_normals_mm=NASHIK_MONTHLY_RAIN_NORMALS_MM,
    ),
    MonitoringWard(
        ward_id="MH-JALGAON",
        location="North Maharashtra - Jalgaon City",
        region="maharashtra",
        ward="Jalgaon Central",
        district="Jalgaon",
        latitude=21.0077,
        longitude=75.5626,
        monthly_rainfall_normals_mm=JALGAON_MONTHLY_RAIN_NORMALS_MM,
    ),
    MonitoringWard(
        ward_id="MH-BHUSAWAL",
        location="North Maharashtra - Bhusawal (Jalgaon)",
        region="maharashtra",
        ward="Bhusawal",
        district="Jalgaon",
        latitude=21.0418,
        longitude=75.7876,
        monthly_rainfall_normals_mm=JALGAON_MONTHLY_RAIN_NORMALS_MM,
    ),
    MonitoringWard(
        ward_id="MH-DHULE",
        location="North Maharashtra - Dhule City",
        region="maharashtra",
        ward="Dhule Central",
        district="Dhule",
        latitude=20.9042,
        longitude=74.7749,
        monthly_rainfall_normals_mm=JALGAON_MONTHLY_RAIN_NORMALS_MM,
    ),
]

WARDS_BY_ID: Dict[str, MonitoringWard] = {w.ward_id: w for w in MONITORING_WARDS}

REGIONS: Dict[str, str] = {
    "mumbai": "Mumbai (Main City)",
    "delhi": "Delhi / North India",
    "maharashtra": "North Maharashtra (Nashik / Jalgaon / Dhule)",
}

# Open-Meteo & OpenAQ endpoints
OPEN_METEO_WEATHER_URL = "https://api.open-meteo.com/v1/forecast"
OPEN_METEO_AIR_QUALITY_URL = "https://air-quality-api.open-meteo.com/v1/air-quality"
OPENAQ_V3_LOCATIONS_URL = "https://api.openaq.org/v3/locations"

# HTTP configuration
DEFAULT_TIMEOUT_SECONDS = 12.0

# Ordered feature vector used identically by train_models.py and risk_model.py
FEATURE_NAMES: List[str] = [
    "temperature_c",
    "humidity_pct",
    "heat_index_c",
    "rainfall_rate_mm_hr",
    "precipitation_24h_mm",
    "cloud_cover_pct",
    "surface_pressure_hpa",
    "wind_speed_kmh",
    "aqi",
    "pm2_5",
    "pm10",
    "soil_moisture",
    "evapotranspiration_mm",
    "rainfall_deficit_pct",
]

# Severity label mapping (order matters for classification metrics)
SEVERITY_TIERS: List[str] = ["Low", "Moderate", "High", "Critical"]

# Hazard type identifiers
HAZARD_TYPES: List[str] = [
    "NORMAL",
    "HEATWAVE",
    "FLASH_FLOOD",
    "AIR_QUALITY",
    "DROUGHT_WATER_SCARCITY",
    "MULTI_HAZARD",
]

# Region-based numeric ID used only for fallback baselines
FALLBACK_BASELINES: Dict[str, Dict[str, float]] = {
    "mumbai": {
        "temperature_c": 31.5,
        "humidity_pct": 74.0,
        "heat_index_c": 38.0,
        "rainfall_rate_mm_hr": 2.0,
        "precipitation_24h_mm": 18.0,
        "cloud_cover_pct": 55.0,
        "surface_pressure_hpa": 1007.0,
        "wind_speed_kmh": 18.0,
        "aqi": 118.0,
        "pm2_5": 42.0,
        "pm10": 88.0,
        "soil_moisture": 0.34,
        "evapotranspiration_mm": 4.2,
        "rainfall_deficit_pct": 5.0,
    },
    "delhi": {
        "temperature_c": 34.0,
        "humidity_pct": 48.0,
        "heat_index_c": 37.5,
        "rainfall_rate_mm_hr": 0.0,
        "precipitation_24h_mm": 0.0,
        "cloud_cover_pct": 22.0,
        "surface_pressure_hpa": 1007.5,
        "wind_speed_kmh": 11.0,
        "aqi": 195.0,
        "pm2_5": 88.0,
        "pm10": 172.0,
        "soil_moisture": 0.21,
        "evapotranspiration_mm": 5.2,
        "rainfall_deficit_pct": 25.0,
    },
    "maharashtra": {
        "temperature_c": 35.5,
        "humidity_pct": 36.0,
        "heat_index_c": 37.8,
        "rainfall_rate_mm_hr": 0.0,
        "precipitation_24h_mm": 0.0,
        "cloud_cover_pct": 18.0,
        "surface_pressure_hpa": 1009.0,
        "wind_speed_kmh": 13.5,
        "aqi": 96.0,
        "pm2_5": 33.0,
        "pm10": 68.0,
        "soil_moisture": 0.14,
        "evapotranspiration_mm": 6.4,
        "rainfall_deficit_pct": 58.0,
    },
}
