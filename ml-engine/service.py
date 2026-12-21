"""Service boundary consumed by the FastAPI backend."""

from __future__ import annotations

from typing import Any

from data_fetcher import REGIONS, fetch_region_metrics
from risk_model import predict_risk, warm_up_models


def get_hyperlocal_signal(region: str) -> dict[str, Any]:
    if region not in REGIONS:
        raise ValueError(f"Unsupported region: {region}")
    metrics = fetch_region_metrics(region)
    prediction = predict_risk(metrics)
    return {
        "location": metrics["location"],
        "region": region,
        "hazard_type": prediction["hazard_type"],
        "severity_tier": prediction["severity_tier"],
        "risk_score": prediction["risk_score"],
        "confidence_score": prediction["confidence_score"],
        "is_false_alarm_risk": prediction["is_false_alarm_risk"],
        "raw_metrics": {
            **metrics,
            "false_alarm_reason": prediction["false_alarm_reason"],
            "ml_severity_estimate": prediction["ml_severity_estimate"],
            "emergency_probability": prediction["emergency_probability"],
            "risk_components": prediction["risk_components"],
            "anomaly_score": prediction["anomaly_score"],
            "is_unusual_reading": prediction["is_unusual_reading"],
        },
    }
