"""Lightweight multi-hazard scoring and synthetic-trained severity classifier.

The score is deterministic and explainable. A small logistic model, trained on
synthetic climate-risk components at startup, adds a severity estimate; explicit
cross-sensor contradictions lower confidence and force human review. Synthetic
training data is a demo baseline, not a field-validated forecast model.
"""

from __future__ import annotations

import math
import random
from functools import lru_cache
from typing import Any

_COMPONENTS = ("heat", "flood", "air_quality", "drought")


def _metric(metrics: dict[str, Any], key: str, default: float) -> float:
    try:
        value = float(metrics.get(key, default))
        return value if math.isfinite(value) else default
    except (TypeError, ValueError):
        return default


def risk_components(metrics: dict[str, Any]) -> dict[str, float]:
    temperature = _metric(metrics, "temperature_c", 32)
    humidity = _metric(metrics, "relative_humidity_percent", 45)
    rain_rate = _metric(metrics, "precipitation_mm_per_hour", 0)
    rainfall_24h = _metric(metrics, "rainfall_24h_mm", 0)
    aqi = _metric(metrics, "us_aqi", 80)
    soil = _metric(metrics, "soil_moisture_m3_m3", 0.22)
    et0 = _metric(metrics, "et0_mm_day", 4)
    deficit = _metric(metrics, "rainfall_deficit_percent", 0)
    return {
        "heat": round(
            min(100.0, max(0.0, (temperature - 32.0) * 5.0 + max(0.0, humidity - 60.0) * 0.35)),
            1,
        ),
        "flood": round(
            min(100.0, max(0.0, rain_rate * 1.55 + rainfall_24h * 0.55)), 1
        ),
        "air_quality": round(min(100.0, max(0.0, (aqi - 50.0) * 0.22)), 1),
        "drought": round(
            min(
                100.0,
                max(
                    0.0,
                    (0.25 - soil) * 250.0
                    + max(0.0, et0 - 3.0) * 4.0
                    + deficit * 0.35,
                ),
            ),
            1,
        ),
    }


def _sigmoid(value: float) -> float:
    value = max(-30.0, min(30.0, value))
    return 1.0 / (1.0 + math.exp(-value))


@lru_cache(maxsize=1)
def _severity_model() -> tuple[float, ...]:
    """Train a compact logistic classifier on synthetic hazard scenarios."""
    rng = random.Random(8128)
    training: list[tuple[tuple[float, ...], int]] = []
    for _ in range(700):
        # Typical low-to-moderate readings across the four hazard dimensions.
        routine = tuple(rng.uniform(0, 54) / 100 for _ in _COMPONENTS)
        training.append(((*routine, 1.0), 0))

        # One dominant hazard signal, with the others in a plausible lower range.
        dominant = rng.randrange(len(_COMPONENTS))
        emergency = [rng.uniform(0, 45) / 100 for _ in _COMPONENTS]
        emergency[dominant] = rng.uniform(55, 100) / 100
        training.append(((*emergency, 1.0), 1))
    rng.shuffle(training)

    weights = [0.0] * (len(_COMPONENTS) + 1)
    learning_rate = 0.45
    for _ in range(90):
        gradients = [0.0] * len(weights)
        for features, label in training:
            probability = _sigmoid(sum(w * x for w, x in zip(weights, features)))
            error = probability - label
            for index, feature in enumerate(features):
                gradients[index] += error * feature
        scale = learning_rate / len(training)
        for index, gradient in enumerate(gradients):
            weights[index] -= scale * gradient
    return tuple(weights)


def _severity_probability(components: dict[str, float]) -> float:
    features = [components[key] / 100.0 for key in _COMPONENTS] + [1.0]
    return _sigmoid(sum(w * x for w, x in zip(_severity_model(), features)))


def _sensor_conflict(metrics: dict[str, Any]) -> str | None:
    """Flag strong single-sensor contradictions; do not flag rare weather alone."""
    rain_rate = _metric(metrics, "precipitation_mm_per_hour", 0)
    humidity = _metric(metrics, "relative_humidity_percent", 45)
    aqi = _metric(metrics, "us_aqi", 80)
    pm25 = _metric(metrics, "pm2_5", 30)
    rainfall_24h = _metric(metrics, "rainfall_24h_mm", 0)
    if rain_rate >= 80 and humidity < 25:
        return "Extreme single-sensor rainfall spike conflicts with low relative humidity."
    if rainfall_24h >= 200 and humidity < 25:
        return "Extreme daily rainfall conflicts with low relative humidity."
    if aqi >= 300 and pm25 < 20:
        return "Very high AQI conflicts with the reported PM2.5 measurement."
    return None


def _out_of_range_reading(metrics: dict[str, Any]) -> bool:
    ranges = {
        "temperature_c": (-10, 60),
        "relative_humidity_percent": (0, 100),
        "precipitation_mm_per_hour": (0, 300),
        "us_aqi": (0, 1000),
        "soil_moisture_m3_m3": (0, 0.8),
    }
    for key, (minimum, maximum) in ranges.items():
        if key in metrics:
            value = _metric(metrics, key, minimum)
            if not minimum <= value <= maximum:
                return True
    return False


def warm_up_models() -> None:
    """Train the tiny synthetic classifier before the first live request."""
    _severity_model()


def predict_risk(metrics: dict[str, Any]) -> dict[str, Any]:
    """Return an explainable risk score, ML estimate, and sensor-quality check."""
    components = risk_components(metrics)
    hazard_key, score = max(components.items(), key=lambda item: item[1])
    hazard_type = {
        "heat": "HEAT",
        "flood": "FLOOD",
        "air_quality": "AIR_QUALITY",
        "drought": "DROUGHT",
    }[hazard_key]

    emergency_probability = _severity_probability(components)
    ml_severity = "EMERGENCY" if emergency_probability >= 0.5 else "ROUTINE"
    confidence = max(emergency_probability, 1.0 - emergency_probability)

    conflict = _sensor_conflict(metrics)
    unusual = _out_of_range_reading(metrics)
    if conflict:
        confidence = min(confidence, 0.45)
    elif unusual:
        confidence = min(confidence, 0.60)

    source_live = bool(metrics.get("source_is_live"))
    if not source_live:
        confidence = min(confidence, 0.62)
    elif _metric(metrics, "data_completeness", 1.0) < 1:
        confidence = min(confidence, 0.68)

    # The deterministic threshold is a safety floor: the classifier cannot
    # downgrade an event with a high rule-based component.
    severity = (
        "EMERGENCY"
        if score >= 55
        or conflict is not None
        or (ml_severity == "EMERGENCY" and score >= 45)
        else "ROUTINE"
    )
    return {
        "hazard_type": hazard_type,
        "severity_tier": severity,
        "risk_score": int(round(score)),
        "confidence_score": round(max(0.0, min(1.0, confidence)), 3),
        "is_false_alarm_risk": conflict is not None,
        "false_alarm_reason": conflict,
        "ml_severity_estimate": ml_severity,
        "emergency_probability": round(emergency_probability, 4),
        "risk_components": components,
        "anomaly_score": -1.0 if conflict else (-0.25 if unusual else 0.5),
        "is_unusual_reading": unusual,
    }
