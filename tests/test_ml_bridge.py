from __future__ import annotations

import sys
from pathlib import Path

ML_ENGINE = Path(__file__).resolve().parents[1] / "ml-engine"
if str(ML_ENGINE) not in sys.path:
    sys.path.insert(0, str(ML_ENGINE))

import service  # noqa: E402
from backend.ml_bridge import to_backend_hazard_signal, warm_up_models  # noqa: E402
from backend.schemas import HazardSignal  # noqa: E402


def test_ml_bridge_maps_false_alarm_to_backend_contract():
    warm_up_models()
    raw = service.simulate_scenario("false_alarm_rain_spike")
    mapped = to_backend_hazard_signal(raw, region="delhi")
    validated = HazardSignal.model_validate(mapped)
    assert validated.hazard_type == "FLOOD"
    assert validated.severity_tier == "EMERGENCY"
    assert validated.is_false_alarm_risk is True
    assert validated.confidence_score <= 0.45
    assert validated.raw_metrics.get("false_alarm_reason")


def test_ml_bridge_maps_maharashtra_drought_to_backend_contract():
    raw = service.simulate_scenario("maharashtra_drought")
    mapped = to_backend_hazard_signal(raw, region="north_maharashtra")
    validated = HazardSignal.model_validate(mapped)
    assert validated.region == "north_maharashtra"
    assert validated.hazard_type in ("DROUGHT", "HEAT")
    assert validated.severity_tier == "EMERGENCY"
    assert validated.is_false_alarm_risk is False


def test_ml_bridge_maps_mumbai_region():
    raw = service.simulate_scenario("delhi_flash_flood")
    raw["location"] = "Mumbai - Dadar / Hindmata (Central Mumbai)"
    mapped = to_backend_hazard_signal(raw, region="mumbai")
    validated = HazardSignal.model_validate(mapped)
    assert validated.region == "mumbai"
    assert validated.hazard_type == "FLOOD"
    assert validated.severity_tier == "EMERGENCY"
