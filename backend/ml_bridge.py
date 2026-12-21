"""Adapter bridging Shreya's `ml-engine/` package to `backend/schemas.py`."""

from __future__ import annotations

import importlib
import sys
from pathlib import Path
from typing import Any

_ML_ENGINE = Path(__file__).resolve().parents[1] / "ml-engine"
if str(_ML_ENGINE) not in sys.path:
    sys.path.insert(0, str(_ML_ENGINE))

_HAZARD_MAP = {
    "HEATWAVE": "HEAT",
    "FLASH_FLOOD": "FLOOD",
    "AIR_QUALITY": "AIR_QUALITY",
    "DROUGHT_WATER_SCARCITY": "DROUGHT",
    "NORMAL": "HEAT",
}

_COMPONENT_TO_HAZARD = {
    "heat": "HEAT",
    "flood": "FLOOD",
    "aqi": "AIR_QUALITY",
    "drought": "DROUGHT",
}


def _map_hazard_type(ml_signal: dict[str, Any]) -> str:
    raw_type = str(ml_signal.get("hazard_type", "NORMAL"))
    if raw_type == "MULTI_HAZARD":
        breakdown = ml_signal.get("hazard_breakdown") or {}
        if breakdown:
            top_component = max(breakdown.items(), key=lambda item: float(item[1]))[0]
            return _COMPONENT_TO_HAZARD.get(top_component, "HEAT")
        return "HEAT"
    if raw_type == "NORMAL":
        breakdown = ml_signal.get("hazard_breakdown") or {}
        if breakdown:
            top_component = max(breakdown.items(), key=lambda item: float(item[1]))[0]
            return _COMPONENT_TO_HAZARD.get(top_component, "AIR_QUALITY")
        return "AIR_QUALITY"
    return _HAZARD_MAP.get(raw_type, "HEAT")


def to_backend_hazard_signal(ml_signal: dict[str, Any], region: str) -> dict[str, Any]:
    """Normalize an ml-engine HazardSignal dict into `backend.schemas.HazardSignal`."""
    raw_metrics = dict(ml_signal.get("raw_metrics") or {})
    anomaly_reasons = ml_signal.get("anomaly_reasons") or []
    if anomaly_reasons and "false_alarm_reason" not in raw_metrics:
        raw_metrics["false_alarm_reason"] = "; ".join(str(r) for r in anomaly_reasons)

    raw_metrics.update(
        {
            "ward_id": ml_signal.get("ward_id"),
            "ward": ml_signal.get("ward"),
            "district": ml_signal.get("district"),
            "latitude": ml_signal.get("latitude"),
            "longitude": ml_signal.get("longitude"),
            "ml_severity_tier": ml_signal.get("severity_tier"),
            "recommended_action": ml_signal.get("recommended_action"),
            "hazard_breakdown": ml_signal.get("hazard_breakdown"),
            "anomaly_score": ml_signal.get("anomaly_score"),
            "model_version": ml_signal.get("model_version"),
        }
    )

    risk_score = int(round(float(ml_signal.get("risk_score", 0.0))))
    risk_score = max(0, min(100, risk_score))
    confidence = max(0.0, min(1.0, float(ml_signal.get("confidence_score", 0.7))))

    return {
        "location": str(ml_signal.get("location") or region),
        "region": region,
        "hazard_type": _map_hazard_type(ml_signal),
        "severity_tier": str(ml_signal.get("routing_tier") or "ROUTINE"),
        "risk_score": risk_score,
        "confidence_score": round(confidence, 4),
        "is_false_alarm_risk": bool(ml_signal.get("is_false_alarm_risk", False)),
        "raw_metrics": raw_metrics,
    }


def get_hyperlocal_signal(region: str) -> dict[str, Any]:
    service = importlib.import_module("service")
    ml_region = "maharashtra" if region == "north_maharashtra" else region
    ward_signals = service.fetch_and_predict_region(ml_region)
    if not ward_signals:
        raise RuntimeError(f"No ML ward predictions returned for region '{region}'")

    # Pick the highest-risk ward in the region for the HITL cycle
    top_signal = max(ward_signals, key=lambda s: float(s.get("risk_score", 0.0)))
    return to_backend_hazard_signal(top_signal, region=region)


def warm_up_models() -> None:
    service = importlib.import_module("service")
    service.get_engine()
