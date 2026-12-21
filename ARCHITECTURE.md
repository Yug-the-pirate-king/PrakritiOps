# PrakritiOps Architecture Guide

This document describes the end-to-end architecture, agent orchestration, ML pipeline, offline resilience mechanics, and privacy boundaries powering **PrakritiOps**.

---

## 1. End-to-End Architecture

PrakritiOps is structured into three decoupled layers communicating through strict Pydantic v2 (`extra="forbid"`) contracts:

```mermaid
flowchart TB
    subgraph L1["1. Client Layer (frontend/ — React 19 + Vite PWA)"]
        direction LR
        Nav["App Shell (App.jsx)\nSkip Link · Online/Offline Sim"]
        Over["Overview (/)\nLive Mumbai Mini-Map + Demo Guide"]
        Cit["Citizen PWA (/citizen)\nEsri Map · GPS Hook · Bottom Sheet"]
        Coord["Coordinator (/coordinator)\nApproval Queue · Risk Map · Audit"]
    end

    subgraph L2["2. Offline Storage Layer (Browser)"]
        IDB["IndexedDB (Dexie.js)\nCached Alerts · Shelters · Queued Reports"]
        SW["Workbox Service Worker (sw.js)\nApp Shell · CacheFirst Map Tiles · NetworkFirst Alerts"]
    end

    subgraph L3["3. Command & Agent Backend (backend/ — FastAPI + LangGraph)"]
        API["FastAPI App (backend/main.py)\nCORS · Validation · Request Routing"]
        Graph["LangGraph HITL Graph (backend/graph.py)\ningest -> playbook -> routing_gate"]
        PB["Playbook Builder (playbooks.py)\n<=3-step EN / HI / MR Plans"]
        Store["SQLite Store (store.py — WAL Mode)\nalerts · audit_logs · citizen_reports · nearby_help"]
        Check["LangGraph SqliteSaver\nprakritiops.checkpoints.sqlite"]
    end

    subgraph L4["4. Hyperlocal ML Risk Engine (ml-engine/)"]
        Bridge["ML Bridge (backend/ml_bridge.py)"]
        Fetch["Telemetry Fetcher (data_fetcher.py)\nOpen-Meteo Weather & AQI · India CPCB NAQI"]
        ModA["Model A: RandomForest + GradientBoosting\nSeverity Tier + 0-100 Risk Score"]
        ModB["Model B: IsolationForest + Rules + Neighbors\nFalse-Alarm & Sensor Glitch Detection"]
        Kag["Kaggle XGBoost Adapter (kaggle_models.py)\nERA5 Heatwave Probability Enricher"]
    end

    Nav --> Over & Cit & Coord
    Cit <--> IDB
    Cit & Coord <--> SW
    Over & Cit & Coord <-->|JSON / HTTP| API
    API --> Graph
    API <--> Store
    Graph --> PB
    Graph <--> Check
    Graph --> Store
    API --> Bridge --> Fetch
    Fetch --> ModA & ModB & Kag
    ModA & ModB & Kag --> Bridge
```

---

## 2. Agentic AI & Human-in-the-Loop (HITL) State Machine

Instead of unconditionally firing alerts from threshold rules, PrakritiOps runs every hazard assessment through a persistent **LangGraph `StateGraph`** backed by `SqliteSaver` (`backend/graph.py`):

1. **`ingest_and_assess`**: Validates the incoming `HazardSignal`, extracts ML confidence, Kaggle heatwave probability (when available), and sensor source, and appends step 1 of `agent_trace`.
2. **`playbook_generator`**: Records anomaly verification or physical consistency checks in `agent_trace`, builds concise `<= 3`-step action plans in English, Hindi, and Marathi for Residents, Commuters, and Coordinators, persists the `DRAFTED` record in `alerts`, and logs the draft event in `audit_logs`.
3. **`routing_gate` (Conditional Branch)**:
   - **`ROUTINE`**: Transitions directly to `auto_publish_node` (`AUTO_PUBLISHED`), keeping day-to-day advisory cards fresh without flooding coordinators.
   - **`EMERGENCY`**: Routes toward `broadcast_node`, but LangGraph compiles with **`interrupt_before=["broadcast_node"]`**, halting execution at the human gate.
4. **Resumption (`POST /api/decide`)**: When a coordinator submits `APPROVE`, `EDIT` (with custom resident steps or text), or `REJECT`, `PrakritiOpsService.decide()` calls `graph.update_state()` and `graph.invoke(None, config)` to resume the exact checkpointed thread (`thread_id`)—surviving backend process restarts cleanly.

```mermaid
stateDiagram-v2
    [*] --> ASSESSED : ingest_and_assess
    ASSESSED --> DRAFTED : playbook_generator (stores DRAFTED + audit_logs)
    DRAFTED --> AUTO_PUBLISHED : severity_tier == ROUTINE
    DRAFTED --> PENDING_APPROVAL : severity_tier == EMERGENCY (interrupt_before broadcast_node)
    PENDING_APPROVAL --> APPROVED : Human APPROVE or EDIT -> broadcast_node
    PENDING_APPROVAL --> REJECTED : Human REJECT -> broadcast_node
    AUTO_PUBLISHED --> [*]
    APPROVED --> [*]
    REJECTED --> [*]
```

---

## 3. ML Risk Scoring & False-Alarm Suppression (`ml-engine/`)

The ML engine prevents single malfunctioning sensors from causing unnecessary emergency dispatches:

- **Live Telemetry (`data_fetcher.py`)**: Fetches real-time Weather (`temperature_2m`, `relative_humidity_2m`, `precipitation`, `soil_moisture`, `wind_speed`, `shortwave_radiation`) and Air Quality (`pm2_5`, `pm10`, `ozone`, `nitrogen_dioxide`) from **Open-Meteo**, calculates India CPCB NAQI sub-indices, and falls back deterministically to regional baselines when offline.
- **Model A — Risk & Severity (`risk_model.py`, `train_models.py`)**:
  - `RandomForestClassifier` (`severity_classifier.joblib`) predicts `Low | Moderate | High | Critical`.
  - `GradientBoostingRegressor` (`risk_regressor.joblib`) computes the composite `0–100` hyperlocal risk index and per-hazard subscores (`heat`, `flood`, `aqi`, `drought`).
- **Model B — Multi-Layer Anomaly Detection**:
  1. `IsolationForest` (`anomaly_detector.joblib` + `anomaly_scaler.joblib`) scores multivariate out-of-regime telemetry.
  2. Physical consistency rules catch impossible combinations (e.g., extreme `>100 mm/hr` rain spike paired with `humidity < 30%` and low cloud cover, or sudden isolated sensor jumps).
  3. Intra-region spatial neighbor checks compare readings across sibling wards in the same region.
  - When a false alarm is suspected, confidence is capped (`is_false_alarm_risk=True`) and `routing_tier` is forced to `EMERGENCY` so the LangGraph agent pauses the alert with a visible false-alarm warning for human rejection.
- **Kaggle Heatwave Enricher (`kaggle_models.py`)**: Adapts Celsius/hPa/Open-Meteo units into ERA5 Kelvin/Pascal/J/m² features for `heatwave.ubj` (optional XGBoost binary heatwave model).

---

## 4. Closed-Loop Citizen <-> Coordinator & Offline PWA

```mermaid
sequenceDiagram
    actor R as Citizen (Mobile PWA)
    participant DB as IndexedDB & SW
    participant BE as FastAPI + SQLite
    actor C as Ward Coordinator

    R->>DB: View cached Mumbai map, shelters & daily advice
    Note over R,DB: Offline toggle / network loss -> reports queued locally
    R->>DB: Submit hazard report or Check In (I'm Safe)
    DB-->>BE: Auto-sync POST /api/citizen/report (idempotent client_id)
    BE-->>C: Appears on Coordinator Risk Map & Coordination Loop
    C->>BE: 1-Click "Convert to Commuter Advisory"
    BE-->>R: Publishes Commuter steps via GET /api/alerts/live
    C->>BE: Approve / Edit / Reject paused Emergency Draft
    BE-->>C: Appends immutable Audit Entry + unlocks WhatsApp Bulletin
```

### Offline Caching Strategy (`frontend/vite.config.js` & `frontend/src/citizen/lib/`)
- **Precache**: App shell JS/CSS/HTML assets cached automatically by Workbox (`dist/sw.js`).
- **Map Tiles**: Keyless `https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}` tiles cached under `CacheFirst` (`map-tiles-cache-v2`, up to 350 entries / 7 days).
- **Live Alerts & Telemetry**: `/api/alerts/live` uses `NetworkFirst` (4s timeout, 24h cache fallback), backed by Dexie IndexedDB tables (`alerts`, `shelters`, `reportQueue`, `meta`) so citizens always see cached alerts, shelters, and SOS tools even without mobile data.
- **Idempotent Report Queue**: Every offline report gets a deterministic `client_id` stored in IndexedDB (`status: 'QUEUED'`). `INSERT OR IGNORE` in `backend/store.py` ensures retries never create duplicate reports.

---

## 5. Nearby Help Radio & Location Privacy Design

The opt-in Nearby Help Radio (`POST /api/citizen/report` + `GET /api/citizen/nearby-help`) protects resident location privacy:

1. **Explicit Consent & Validation**: `schemas.CitizenReport` rejects `share_with_nearby=True` unless `report_type == "SOS"` and valid `(region, lat, lng)` coordinates are supplied (`422` otherwise).
2. **No Exact GPS Retention in General Feeds**: Inside `SQLiteStore.save_report()`, exact `lat`, `lng`, and `share_with_nearby` are scrubbed (`None` / `False`) before persisting the JSON payload into `citizen_reports`. Thus `/api/citizen/reports` never retains or leaks raw device GPS.
3. **Coarsened & Short-Lived Pins**: When `share_with_nearby=True`, `save_report()` creates a separate record in `nearby_help` with coordinates **rounded to 3 decimal places** (~111m neighborhood scale) and **`expires_at = created_at + 30 minutes`** (expired records are pruned automatically).
4. **Scoped Discovery & Idempotent Responses**: `list_nearby_help()` filters by `region`, active expiry, and Haversine radius (`250m–5000m`, sorted nearest-first). Responders increment `responder_count` via a unique `(request_id, responder_id)` constraint in `nearby_help_responses`.

---

## 6. Mobile UX & Accessibility Architecture

- **Full-Height Map Layout**: Citizen view uses `h-[calc(100dvh-108px)] sm:h-[calc(100dvh-64px)]` paired with an `absolute inset-0` Leaflet map stage and `map.invalidateSize()` listeners so dynamic mobile browser toolbars or header wrapping never collapse the map container.
- **Mobile Bottom-Sheet Pattern**: On `<768px` screens, drawers collapse on load to keep the full Mumbai map and `SOS` / `Check In` controls clear, and open into a full-scroll modal sheet with a tap-to-close backdrop, `Escape` key handler, auto-focus management, and quick SOS/Check-In footer actions.
- **WCAG Contrast & Touch Sizing**: Minimum `44×44px` (`min-h-11` / `h-12 w-12`) interactive controls, `touch-action: manipulation`, high-contrast `3px` `:focus-visible` outlines, WCAG AA ink/badge pairings (`#D92D20`, `slate-700`/`900`), `role="img"` telemetry labels, `aria-live="polite"` feedback regions, and `@media (prefers-reduced-motion: reduce)` animation suppression.
