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


def get_model_showcase() -> dict[str, Any]:
    """Expose saved evaluation metrics and honest artifact/runtime status."""
    service = importlib.import_module("service")
    engine = service.get_engine()
    metrics = engine.get_metrics()
    classifier = metrics.get("model_a_severity_classifier", {})
    regressor = metrics.get("model_a_risk_regressor", {})
    isolation = metrics.get("model_b_isolation_forest_raw", {})
    hybrid = metrics.get("model_b_hybrid_false_alarm_detector", {})
    return {
        "model_version": metrics.get("model_version"),
        "trained_at": metrics.get("trained_at"),
        "dataset": metrics.get("dataset", {}),
        "models": [
            {
                "id": "severity",
                "name": "Multi-hazard severity classifier",
                "algorithm": classifier.get("algorithm"),
                "accuracy": classifier.get("accuracy"),
                "macro_f1": classifier.get("macro_f1"),
                "weighted_f1": classifier.get("weighted_f1"),
                "per_class_f1": classifier.get("per_class_f1", {}),
                "confusion_matrix": classifier.get("confusion_matrix", []),
                "confusion_matrix_labels": classifier.get("confusion_matrix_labels", []),
            },
            {
                "id": "risk",
                "name": "0–100 risk score regressor",
                "algorithm": regressor.get("algorithm"),
                "r2": regressor.get("r2"),
                "mae_points": regressor.get("mae_points"),
                "rmse_points": regressor.get("rmse_points"),
            },
            {
                "id": "anomaly",
                "name": "False-alarm detection",
                "algorithm": hybrid.get("algorithm"),
                "precision": hybrid.get("precision"),
                "recall": hybrid.get("recall"),
                "f1": hybrid.get("f1"),
                "false_positive_rate_on_real_weather": hybrid.get(
                    "false_positive_rate_on_real_weather"
                ),
                "raw_isolation_forest": {
                    "precision": isolation.get("precision"),
                    "recall": isolation.get("recall"),
                    "f1": isolation.get("f1"),
                    "false_positive_rate_on_real_weather": isolation.get(
                        "false_positive_rate_on_real_weather"
                    ),
                },
            },
        ],
        "feature_importances": [
            {"name": name, "value": value}
            for name, value in classifier.get("feature_importances", {}).items()
        ],
        "artifacts_loaded": {
            "severity_classifier": engine.clf is not None,
            "risk_regressor": engine.reg is not None,
            "isolation_forest": engine.iso is not None,
            "anomaly_scaler": engine.scaler is not None,
            "optional_kaggle_heatwave": engine.kaggle_heatwave.is_available,
        },
        "evaluation_note": (
            "Classifier/regressor scores are on a generated, physics-calibrated held-out set. "
            "Anomaly scores use held-out clean regimes plus injected sensor-fault examples; "
            "these are evaluation results, not field-performance guarantees."
        ),
        "scenarios": sorted(service.DEMO_SCENARIOS),
    }


def simulate_ml_scenario(scenario: str) -> dict[str, Any]:
    service = importlib.import_module("service")
    return service.simulate_scenario(scenario)


def predict_ml_input(payload: dict[str, Any]) -> dict[str, Any]:
    service = importlib.import_module("service")
    return service.predict_risk(payload)
