# PrakritiOps — ML Risk & False-Alarm Engine (`ml-engine/`)

**Owner:** Shreya (Branch: `dev-ml`)

Hyperlocal climate risk scoring, live weather/soil/AQI ingestion, and multi-layer false-alarm detection for **Delhi / North India** and **North Maharashtra (Nashik / Jalgaon / Dhule)**.

---

## Architecture

| File | Purpose |
| :--- | :--- |
| `config.py` | 10 hyperlocal wards across Delhi NCR & North Maharashtra, IMD monthly rainfall normals, feature ordering, fallback baselines |
| `schemas.py` | Shared Pydantic contract (`HazardSignal`, `PredictRequest`, `HazardBreakdown`, `RawMetrics`) |
| `data_fetcher.py` | Live no-key **Open-Meteo** Weather, Soil Moisture, ET₀, 14-day rainfall deficit & Air Quality fetcher (+ optional **OpenAQ v3** enrichment via `OPENAQ_API_KEY`) with India CPCB NAQI calculation and offline fallback |
| `train_models.py` | Generates IMD/CPCB/NDMA-anchored training data, trains **Model A** (Severity Classifier + Risk Regressor) and **Model B** (Isolation Forest), evaluates hybrid false-alarm detector, saves `artifacts/` |
| `risk_model.py` | Singleton inference engine combining Model A + Model B (Isolation Forest + physical consistency rules + intra-region spatial neighbor cross-checks) |
| `service.py` | Direct Python integration API (`predict_risk`, `predict_batch`, `fetch_and_predict_all`, `simulate_scenario`) + standalone FastAPI microservice |
| `artifacts/` | Saved `.joblib` models + `metrics.json` |
| `tests/test_ml_engine.py` | 13 automated pytest checks covering real disasters, false-alarm suppression, spatial checks, offline fallback, and FastAPI endpoints |

---

## Quick Start

```bash
cd ml-engine
pip install -r requirements.txt

# (Optional) Retrain models and regenerate artifacts/metrics.json
python train_models.py

# Run test suite
pytest tests/test_ml_engine.py -v

# Start standalone FastAPI microservice on port 8001
uvicorn service:app --host 0.0.0.0 --port 8001 --reload
```

---

## Direct Python Integration (for `backend/graph.py`)

Because the folder name uses a hyphen (`ml-engine`), add it to `sys.path` once in `backend/graph.py`:

```python
import sys
from pathlib import Path

ML_ENGINE_DIR = Path(__file__).resolve().parents[1] / "ml-engine"
if str(ML_ENGINE_DIR) not in sys.path:
    sys.path.insert(0, str(ML_ENGINE_DIR))

from service import (
    fetch_and_predict_all,
    fetch_and_predict_region,
    predict_batch,
    predict_risk,
    simulate_scenario,
)

# 1. Score a single location payload (also accepts flat alias keys like temp/humidity/rainfall)
signal = predict_risk({
    "location": "Delhi NCR - Connaught Place (Central Delhi)",
    "region": "delhi",
    "raw_metrics": {"temperature_c": 46.2, "humidity_pct": 22.0, "aqi": 218.0},
})

# 2. Fetch live Open-Meteo data for all 10 wards with spatial cross-checks
live_signals = fetch_and_predict_all()

# 3. Trigger a deterministic Chaos Simulator scenario
false_alarm = simulate_scenario("false_alarm_rain_spike")
assert false_alarm["is_false_alarm_risk"] is True
assert false_alarm["routing_tier"] == "EMERGENCY"  # pauses LangGraph for human rejection
```

---

## Standalone FastAPI Endpoints

- `GET /health` — Service status, model version, monitored ward count
- `GET /regions` — List of monitored Delhi NCR & North Maharashtra wards
- `GET /predict/live` — Live Open-Meteo fetch + ML predictions (optional `?region=delhi|maharashtra`)
- `POST /predict` — Predict `HazardSignal` for a single ward payload
- `POST /predict/batch` — Predict `HazardSignal` list with intra-region spatial neighbor checks
- `GET /scenarios` — Available Chaos Simulator scenario keys (`delhi_heatwave`, `delhi_flash_flood`, `delhi_aqi_spike`, `maharashtra_drought`, `false_alarm_rain_spike`, `false_alarm_aqi_glitch`, `normal_day`)
- `GET /simulate/{scenario_name}` — Run a Chaos Simulator scenario through the real ML pipeline
- `GET /model/metrics` — Saved model metrics, confusion matrix, and feature importances

---

## `HazardSignal` API Contract

```json
{
  "location": "Delhi NCR - Hauz Khas (South Delhi)",
  "ward_id": "DL-SOUTH",
  "region": "delhi",
  "ward": "Hauz Khas",
  "district": "South Delhi",
  "latitude": 28.5494,
  "longitude": 77.2001,
  "hazard_type": "FLASH_FLOOD",
  "severity_tier": "Critical",
  "routing_tier": "EMERGENCY",
  "risk_score": 91.3,
  "severity_probabilities": { "Low": 0.0, "Moderate": 0.0, "High": 0.0, "Critical": 1.0 },
  "confidence_score": 0.221,
  "is_false_alarm_risk": true,
  "false_alarm_warning": true,
  "anomaly_score": 0.92,
  "anomaly_reasons": [
    "Rain sensor reports 198.0 mm/hr while humidity is 20.0% and cloud cover is 5.0% (likely broken tipping-bucket gauge)."
  ],
  "recommended_action": "HITL_REVIEW_POSSIBLE_FALSE_ALARM",
  "hazard_breakdown": { "heat": 46.2, "flood": 100.0, "aqi": 43.0, "drought": 24.3 },
  "raw_metrics": { "...": "..." },
  "model_version": "prakritiops-ml-1.0",
  "timestamp": "2026-12-21T04:36:30+00:00"
}
```

Both `is_false_alarm_risk` and `false_alarm_warning` are emitted with identical boolean values so Phase 1 and Phase 2 consumers remain 100% compatible.

---

## Model Evaluation Summary (Phase 4 Pitch Slide)

Trained on **4,000** physics-calibrated samples (3,000 train / 1,000 stratified test) anchored to **IMD**, **CPCB NAQI**, **NDMA**, and **MahaWRD** thresholds (`artifacts/metrics.json`):

### Model A — Multi-Hazard Severity & Risk Score
- **RandomForestClassifier (220 trees, balanced):**
  - Accuracy: **94.4%**
  - Macro F1: **0.932** | Weighted F1: **0.944**
  - Per-class F1: Low `0.942`, Moderate `0.878`, High `0.928`, Critical `0.981`
  - **Zero** severe misclassifications across non-adjacent tiers (no `Low ↔ High` or `Moderate ↔ Critical` flips)
- **GradientBoostingRegressor (220 trees, depth 4):**
  - `R² = 0.994` | `MAE = 1.54 pts` (on 0–100 scale) | `RMSE = 2.25 pts`

### Model B — False-Alarm / Sensor Anomaly Detector
Evaluated on **500 held-out real weather events** (including real heatwaves, flash floods, smog, and droughts) + **300 injected single-sensor faults**:
- **Raw IsolationForest** (`StandardScaler + IsolationForest`, 240 trees, `contamination=0.02`):
  - Precision: **0.898** | Recall: **0.263** | Real-weather FPR: **0.018** (flags novel multi-sensor outliers without hand-coded rules)
- **Hybrid Detector** (`IsolationForest` + cross-sensor physics consistency rules; spatial neighbor cross-checks also run at batch/live inference):
  - Precision: **1.000** | Recall: **1.000** | F1: **1.000** | Real-weather FPR: **0.000**
  - *Note:* The 1.000 score reflects the 5 synthetic sensor-fault families used in benchmark evaluation; in production, IsolationForest adds coverage for unforeseen out-of-distribution sensor glitches while spatial neighbor cross-checks flag isolated single-ward spikes.
