"""Pydantic schemas defining the ML Engine output contract (HazardSignal).

Matches the shared API contract specified in prakritiops_hackathon_execution_plan.md:
- Phase 1 fields: location, hazard_type, severity_tier, confidence_score,
  is_false_alarm_risk, raw_metrics
- Phase 2 fields: risk_score (0-100), false_alarm_warning (alias mirrored to
  is_false_alarm_risk), routing_tier (ROUTINE vs EMERGENCY for LangGraph Node 3)
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, Field

SeverityTier = Literal["Low", "Moderate", "High", "Critical"]
RoutingTier = Literal["ROUTINE", "EMERGENCY"]
HazardType = Literal[
    "NORMAL",
    "HEATWAVE",
    "FLASH_FLOOD",
    "AIR_QUALITY",
    "DROUGHT_WATER_SCARCITY",
    "MULTI_HAZARD",
]


class RawMetrics(BaseModel):
    """Normalized multi-sensor environmental metrics for a hyperlocal ward."""

    temperature_c: float = Field(..., description="2m air temperature (°C)")
    humidity_pct: float = Field(..., description="Relative humidity (%)")
    heat_index_c: float = Field(..., description="Apparent temperature / heat index (°C)")
    rainfall_rate_mm_hr: float = Field(0.0, description="Instantaneous rainfall rate (mm/hr)")
    precipitation_24h_mm: float = Field(0.0, description="Cumulative 24-hour precipitation (mm)")
    cloud_cover_pct: float = Field(20.0, description="Total cloud cover (%)")
    surface_pressure_hpa: float = Field(1010.0, description="Surface pressure (hPa)")
    wind_speed_kmh: float = Field(10.0, description="10m wind speed (km/h)")
    aqi: float = Field(100.0, description="Air Quality Index (India CPCB NAQI scale, 0-500+)")
    us_aqi: Optional[float] = Field(None, description="Open-Meteo US AQI value when available")
    pm2_5: float = Field(35.0, description="PM2.5 concentration (µg/m³)")
    pm10: float = Field(70.0, description="PM10 concentration (µg/m³)")
    nitrogen_dioxide: Optional[float] = Field(None, description="NO₂ (µg/m³)")
    ozone: Optional[float] = Field(None, description="O₃ (µg/m³)")
    soil_moisture: float = Field(0.22, description="Root-zone / surface soil moisture (m³/m³)")
    evapotranspiration_mm: float = Field(4.5, description="Daily FAO ET₀ evapotranspiration (mm/day)")
    rainfall_deficit_pct: float = Field(
        0.0, description="14-day rainfall deficit relative to IMD monthly normal (%)"
    )
    data_source: str = Field(
        "open-meteo", description="Origin: open-meteo | open-meteo+openaq | chaos_simulator | fallback_synthetic"
    )
    observed_at: Optional[str] = Field(None, description="Observation timestamp (ISO-8601)")


class PredictRequest(BaseModel):
    """Input payload for single-location risk prediction."""

    location: str = Field(..., description="Human-readable location or ward label")
    region: Optional[str] = Field(None, description="delhi | maharashtra")
    ward_id: Optional[str] = Field(None, description="Optional ward identifier e.g. DL-CENTRAL")
    ward: Optional[str] = Field(None, description="Ward name")
    district: Optional[str] = Field(None, description="District name")
    latitude: Optional[float] = Field(None, description="Latitude in decimal degrees")
    longitude: Optional[float] = Field(None, description="Longitude in decimal degrees")
    raw_metrics: Dict[str, Any] = Field(
        default_factory=dict,
        description="Sensor/weather metrics dict; missing values fall back to safe regional defaults.",
    )
    neighbor_metrics: Optional[List[Dict[str, Any]]] = Field(
        default=None,
        description="Optional list of neighboring ward metric dicts for spatial consistency cross-checking.",
    )


class HazardBreakdown(BaseModel):
    """Per-hazard normalized risk sub-scores (0-100)."""

    heat: float = Field(..., ge=0.0, le=100.0)
    flood: float = Field(..., ge=0.0, le=100.0)
    aqi: float = Field(..., ge=0.0, le=100.0)
    drought: float = Field(..., ge=0.0, le=100.0)


class HazardSignal(BaseModel):
    """Standardized hazard risk signal consumed by LangGraph backend & Coordinator UI."""

    location: str
    ward_id: Optional[str] = None
    region: Optional[str] = None
    ward: Optional[str] = None
    district: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None

    hazard_type: HazardType
    severity_tier: SeverityTier
    routing_tier: RoutingTier = Field(
        ..., description="ROUTINE (auto-publish) vs EMERGENCY (pause for HITL approval)"
    )
    risk_score: float = Field(..., ge=0.0, le=100.0, description="Normalized 0-100 hyperlocal risk score")
    severity_probabilities: Dict[str, float] = Field(
        default_factory=dict, description="Classifier probability distribution over Low/Moderate/High/Critical"
    )

    confidence_score: float = Field(
        ..., ge=0.0, le=1.0, description="Overall trustworthiness of the signal (0-1)"
    )
    is_false_alarm_risk: bool = Field(
        ..., description="True when sensor/metric anomaly detector flags a likely false alarm"
    )
    false_alarm_warning: bool = Field(
        ..., description="Mirrors is_false_alarm_risk for Phase 2 contract compatibility"
    )
    anomaly_score: float = Field(
        ..., description="Normalized anomaly intensity (0=normal physics, 1=strong sensor contradiction)"
    )
    anomaly_reasons: List[str] = Field(
        default_factory=list, description="Human-readable explanations for coordinator HITL review"
    )
    recommended_action: str = Field(
        ...,
        description="AUTO_PUBLISH | HITL_APPROVE_EMERGENCY | HITL_REVIEW_POSSIBLE_FALSE_ALARM",
    )

    hazard_breakdown: HazardBreakdown
    raw_metrics: Dict[str, Any]
    model_version: str = "prakritiops-ml-1.0"
    timestamp: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
