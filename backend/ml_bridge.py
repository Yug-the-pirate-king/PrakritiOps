"""Loader for the `ml-engine/` directory (hyphenated to match the repo contract)."""

from __future__ import annotations

import importlib
import sys
from pathlib import Path
from typing import Any

_ML_ENGINE = Path(__file__).resolve().parents[1] / "ml-engine"
if str(_ML_ENGINE) not in sys.path:
    sys.path.insert(0, str(_ML_ENGINE))


def get_hyperlocal_signal(region: str) -> dict[str, Any]:
    service = importlib.import_module("service")
    return service.get_hyperlocal_signal(region)


def warm_up_models() -> None:
    service = importlib.import_module("service")
    service.warm_up_models()
