"""Clean Python & FastAPI service layer for PrakritiOps ML Engine.

Direct Python import (for backend/graph.py):
    import sys
    from pathlib import Path
    sys.path.insert(0, str(Path("ml-engine").resolve()))
    from service import predict_risk, predict_batch, fetch_and_predict_all, simulate_scenario

Standalone FastAPI microservice:
    cd ml-engine
    uvicorn service:app --host 0.0.0.0 --port 8001 --reload
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

try:
    from .config import MONITORING_WARDS, REGIONS
    from .data_fetcher import fetch_region_data
    from .risk_model import get_engine
    from .schemas import HazardSignal, PredictRequest
except ImportError:
    from config import MONITORING_WARDS, REGIONS  # type: ignore[no-redef]
    from data_fetcher import fetch_region_data  # type: ignore[no-redef]
    from risk_model import get_engine  # type: ignore[no-redef]
    from schemas import HazardSignal, PredictRequest  # type: ignore[no-redef]

# Prebuilt synthetic scenarios aligned with the 3-minute live demo script
DEMO_SCENARIOS: Dict[str, Dict[str, Any]] = {
    "delhi_heatwave": {
        "ward_id": "DL-CENTRAL",
        "location": "Delhi NCR - Connaught Place (Central Delhi)",
        "region": "delhi",
        "ward": "Connaught Place",
        "district": "Central Delhi",
        "latitude": 28.6315,
        "longitude": 77.2167,
        "raw_metrics": {
            "temperature_c": 46.2,
            "humidity_pct": 22.0,
            "heat_index_c": 47.4,
            "rainfall_rate_mm_hr": 0.0,
            "precipitation_24h_mm": 0.0,
            "cloud_cover_pct": 6.0,
            "surface_pressure_hpa": 1001.5,
            "wind_speed_kmh": 14.0,
            "aqi": 218.0,
            "pm2_5": 96.0,
            "pm10": 210.0,
            "soil_moisture": 0.11,
            "evapotranspiration_mm": 8.6,
            "rainfall_deficit_pct": 78.0,
            "data_source": "chaos_simulator",
        },
    },
    "delhi_flash_flood": {
        "ward_id": "DL-EAST",
        "location": "Delhi NCR - Anand Vihar (East Delhi)",
        "region": "delhi",
        "ward": "Anand Vihar",
        "district": "East Delhi",
        "latitude": 28.6469,
        "longitude": 77.3160,
        "raw_metrics": {
            "temperature_c": 26.4,
            "humidity_pct": 94.0,
            "heat_index_c": 30.1,
            "rainfall_rate_mm_hr": 68.5,
            "precipitation_24h_mm": 146.0,
            "cloud_cover_pct": 98.0,
            "surface_pressure_hpa": 993.8,
            "wind_speed_kmh": 39.0,
            "aqi": 54.0,
            "pm2_5": 18.0,
            "pm10": 34.0,
            "soil_moisture": 0.49,
            "evapotranspiration_mm": 1.7,
            "rainfall_deficit_pct": 0.0,
            "data_source": "chaos_simulator",
        },
    },
    "delhi_aqi_spike": {
        "ward_id": "DL-NORTH",
        "location": "Delhi NCR - Rohini (North West Delhi)",
        "region": "delhi",
        "ward": "Rohini",
        "district": "North West Delhi",
        "latitude": 28.7495,
        "longitude": 77.0565,
        "raw_metrics": {
            "temperature_c": 17.5,
            "humidity_pct": 68.0,
            "heat_index_c": 17.5,
            "rainfall_rate_mm_hr": 0.0,
            "precipitation_24h_mm": 0.0,
            "cloud_cover_pct": 35.0,
            "surface_pressure_hpa": 1016.2,
            "wind_speed_kmh": 3.5,
            "aqi": 438.0,
            "pm2_5": 298.0,
            "pm10": 465.0,
            "soil_moisture": 0.23,
            "evapotranspiration_mm": 2.4,
            "rainfall_deficit_pct": 20.0,
            "data_source": "chaos_simulator",
        },
    },
    "maharashtra_drought": {
        "ward_id": "MH-JALGAON",
        "location": "North Maharashtra - Jalgaon City",
        "region": "maharashtra",
        "ward": "Jalgaon Central",
        "district": "Jalgaon",
        "latitude": 21.0077,
        "longitude": 75.5626,
        "raw_metrics": {
            "temperature_c": 41.2,
            "humidity_pct": 21.0,
            "heat_index_c": 40.9,
            "rainfall_rate_mm_hr": 0.0,
            "precipitation_24h_mm": 0.0,
            "cloud_cover_pct": 5.0,
            "surface_pressure_hpa": 1005.8,
            "wind_speed_kmh": 17.0,
            "aqi": 124.0,
            "pm2_5": 48.0,
            "pm10": 112.0,
            "soil_moisture": 0.06,
            "evapotranspiration_mm": 9.1,
            "rainfall_deficit_pct": 94.0,
            "data_source": "chaos_simulator",
        },
    },
    "false_alarm_rain_spike": {
        "ward_id": "DL-SOUTH",
        "location": "Delhi NCR - Hauz Khas (South Delhi)",
        "region": "delhi",
        "ward": "Hauz Khas",
        "district": "South Delhi",
        "latitude": 28.5494,
        "longitude": 77.2001,
        "raw_metrics": {
            "temperature_c": 37.8,
            "humidity_pct": 20.0,
            "heat_index_c": 37.2,
            "rainfall_rate_mm_hr": 198.0,
            "precipitation_24h_mm": 205.0,
            "cloud_cover_pct": 5.0,
            "surface_pressure_hpa": 1015.5,
            "wind_speed_kmh": 8.0,
            "aqi": 165.0,
            "pm2_5": 74.0,
            "pm10": 148.0,
            "soil_moisture": 0.14,
            "evapotranspiration_mm": 6.8,
            "rainfall_deficit_pct": 42.0,
            "data_source": "chaos_simulator",
        },
    },
    "false_alarm_aqi_glitch": {
        "ward_id": "MH-NASHIK",
        "location": "North Maharashtra - Nashik City",
        "region": "maharashtra",
        "ward": "Nashik Central",
        "district": "Nashik",
        "latitude": 19.9975,
        "longitude": 73.7898,
        "raw_metrics": {
            "temperature_c": 27.5,
            "humidity_pct": 58.0,
            "heat_index_c": 28.2,
            "rainfall_rate_mm_hr": 0.0,
            "precipitation_24h_mm": 0.0,
            "cloud_cover_pct": 24.0,
            "surface_pressure_hpa": 1012.0,
            "wind_speed_kmh": 12.0,
            "aqi": 485.0,
            "pm2_5": 11.0,
            "pm10": 21.0,
            "soil_moisture": 0.24,
            "evapotranspiration_mm": 4.2,
            "rainfall_deficit_pct": 22.0,
            "data_source": "chaos_simulator",
        },
    },
    "normal_day": {
        "ward_id": "MH-NASHIK",
        "location": "North Maharashtra - Nashik City",
        "region": "maharashtra",
        "ward": "Nashik Central",
        "district": "Nashik",
        "latitude": 19.9975,
        "longitude": 73.7898,
        "raw_metrics": {
            "temperature_c": 26.8,
            "humidity_pct": 54.0,
            "heat_index_c": 27.1,
            "rainfall_rate_mm_hr": 0.0,
            "precipitation_24h_mm": 0.0,
            "cloud_cover_pct": 20.0,
            "surface_pressure_hpa": 1012.8,
            "wind_speed_kmh": 10.5,
            "aqi": 72.0,
            "pm2_5": 24.0,
            "pm10": 48.0,
            "soil_moisture": 0.27,
            "evapotranspiration_mm": 3.8,
            "rainfall_deficit_pct": 12.0,
            "data_source": "chaos_simulator",
        },
    },
}


def predict_risk(location_data: Dict[str, Any]) -> Dict[str, Any]:
    """Primary Python integration point called directly by backend/graph.py.

    Accepts either a full location dict (`location`, `region`, `raw_metrics`)
    or a flat metrics dict. Returns a JSON-serializable HazardSignal dict.
    """
    signal: HazardSignal = get_engine().assess_location(location_data)
    return signal.model_dump()


def predict_batch(locations_data: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Predict risk for multiple wards with automatic intra-region spatial checks."""
    signals: List[HazardSignal] = get_engine().assess_batch(locations_data)
    return [s.model_dump() for s in signals]


def fetch_and_predict_region(region: str) -> List[Dict[str, Any]]:
    """Fetch live Open-Meteo weather/soil/AQI data for one region and score it."""
    raw_wards = fetch_region_data(region=region)
    return predict_batch(raw_wards)


def fetch_and_predict_all() -> List[Dict[str, Any]]:
    """Fetch live data for both Delhi NCR and North Maharashtra and score all wards."""
    raw_wards = fetch_region_data(region=None)
    return predict_batch(raw_wards)


def simulate_scenario(scenario_name: str) -> Dict[str, Any]:
    """Run one of the prebuilt chaos/demo scenarios through the real ML pipeline."""
    key = scenario_name.strip().lower()
    if key not in DEMO_SCENARIOS:
        raise ValueError(
            f"Unknown scenario '{scenario_name}'. Available: {sorted(DEMO_SCENARIOS.keys())}"
        )
    payload = dict(DEMO_SCENARIOS[key])
    payload["raw_metrics"] = dict(payload["raw_metrics"])
    payload["raw_metrics"]["observed_at"] = datetime.now(timezone.utc).isoformat()
    return predict_risk(payload)


def get_model_metrics() -> Dict[str, Any]:
    """Return trained model evaluation metrics and feature importances."""
    return get_engine().get_metrics()


# --- Standalone FastAPI Microservice ---
app = FastAPI(
    title="PrakritiOps ML Risk & False-Alarm Engine",
    description=(
        "Hyperlocal multi-hazard risk scoring, live Open-Meteo weather/soil/AQI ingestion, "
        "and Isolation Forest + physics-based false-alarm detection for Delhi NCR & North Maharashtra."
    ),
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health_check() -> Dict[str, Any]:
    engine = get_engine()
    return {
        "status": "ok",
        "service": "prakritiops-ml-engine",
        "model_version": engine.metrics.get("model_version"),
        "regions": list(REGIONS.keys()),
        "wards_monitored": len(MONITORING_WARDS),
    }


@app.get("/regions")
def list_regions() -> Dict[str, Any]:
    return {
        "regions": REGIONS,
        "wards": [
            {
                "ward_id": w.ward_id,
                "location": w.location,
                "region": w.region,
                "ward": w.ward,
                "district": w.district,
                "latitude": w.latitude,
                "longitude": w.longitude,
            }
            for w in MONITORING_WARDS
        ],
    }


@app.get("/predict/live", response_model=List[HazardSignal])
def predict_live(
    region: Optional[str] = Query(
        default=None,
        description="Optional filter: 'delhi' or 'maharashtra'. Omit for all wards.",
    )
) -> List[Dict[str, Any]]:
    try:
        raw_wards = fetch_region_data(region=region)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return predict_batch(raw_wards)


@app.post("/predict", response_model=HazardSignal)
def predict_single(request: PredictRequest) -> Dict[str, Any]:
    return predict_risk(request.model_dump())


@app.post("/predict/batch", response_model=List[HazardSignal])
def predict_multiple(requests: List[PredictRequest]) -> List[Dict[str, Any]]:
    return predict_batch([r.model_dump() for r in requests])


@app.get("/scenarios")
def list_scenarios() -> Dict[str, List[str]]:
    return {"scenarios": sorted(DEMO_SCENARIOS.keys())}


@app.get("/simulate/{scenario_name}", response_model=HazardSignal)
def run_simulation(scenario_name: str) -> Dict[str, Any]:
    try:
        return simulate_scenario(scenario_name)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.get("/model/metrics")
def model_metrics() -> Dict[str, Any]:
    return get_model_metrics()
