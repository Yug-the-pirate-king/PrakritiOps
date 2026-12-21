# PrakritiOps

**Hyperlocal Climate Intelligence, Human-in-the-Loop Command & Offline Citizen Safety Map**

PrakritiOps turns real-time hyperlocal climate signals into coordinated community action—supporting residents **day-to-day** (daily AQI, coastal heat index, and commute advisories) and **during sudden emergencies** (flash floods, heatwaves, false-alarm suppression, and neighborhood SOS).

Built with a **Mumbai-first** operational focus (alongside North Maharashtra monitoring), PrakritiOps bridges a multi-model Python ML pipeline, a stateful **LangGraph Human-in-the-Loop (HITL)** agent, a FastAPI + SQLite command backend, and a mobile-first **offline-capable React PWA**.

---

## Key Capabilities

- **Day-to-Day + Emergency Utility (`/citizen`)**
  - **Today's Ward Status & Risk Gauge**: Live daily temperature, relative humidity, India CPCB NAQI, PM2.5, and tailored **Resident vs. Commuter** tips.
  - **Map-First Mobile UI**: Bright keyless Esri `World_Topo_Map` street/coastline tiles, live browser GPS tracking (`navigator.geolocation` with Mumbai fallback), nearest cached shelters/cooling centers/hospitals, and accessible mobile bottom sheets.
  - **Multilingual Voice & Playbooks**: `<= 3`-step action cards in **English, Hindi (`हिंदी`), and Marathi (`मराठी`)** with Web Speech API read-aloud.
  - **Offline Resilience & SOS Toolkit**: `IndexedDB` (`Dexie`) queues ground hazard reports and `"Check In (I'm Safe)"` pings offline for automatic sync when connectivity returns, alongside one-tap emergency dials (`112`, `108`, `1078`, `101`) and an audio/vibration/screen Morse SOS flasher.
  - **Opt-In Nearby Help Radio**: Residents in urgent need can explicitly opt in to share a **30-minute, neighborhood-coarsened (~111m)** SOS request within a 3 km radius without exposing exact GPS to the public report feed.
- **Agentic AI with Transparent Human Oversight (`/coordinator`)**
  - **Visible LangGraph Agent Decision Trace**: Every pending draft surfaces its 4-step reasoning timeline (data ingestion, physical/ML anomaly verdict, confidence score, and HITL routing reason).
  - **ML False-Alarm Suppression**: Combines `RandomForestClassifier`, `GradientBoostingRegressor`, `IsolationForest`, physical consistency rules (e.g., 195 mm rain reported at 21% humidity), and intra-region neighbor cross-checks to flag faulty sensors before public panic spreads.
  - **Human-in-the-Loop Gate**: Emergency alerts pause at `interrupt_before=["broadcast_node"]` in persistent SQLite checkpoints until a coordinator **Approves**, **Edits & Approves**, or **Rejects**.
  - **Closed-Loop Coordination**: Resident hazard reports (`ROAD_BLOCKED`, `WATER_SHORTAGE`, etc.) and `IM_SAFE` check-ins sync to the Coordinator dashboard, where coordinators can convert ground truth into live Commuter Advisories in one click and export verified **WhatsApp bulletins**.

---

## System Architecture

> Full deep-dive technical reference: see **[ARCHITECTURE.md](./ARCHITECTURE.md)**.

```mermaid
flowchart TB
    subgraph Clients["Frontend PWA (React 19 + Vite + Leaflet + Dexie)"]
        O["Overview Landing (/) — Live Mumbai GPS Mini-Map"]
        C["Citizen Safety Map (/citizen) — Offline Map, SOS & Check-In"]
        D["Coordinator Command (/coordinator) — HITL Queue, Risk Map & Audit"]
    end

    subgraph API["FastAPI Backend & Agent Orchestration (backend/)"]
        F["FastAPI REST API (:8000)"]
        G["LangGraph StateGraph (interrupt_before broadcast_node)"]
        B["ML Bridge (ml_bridge.py)"]
        S["SQLite Store + Checkpoint Saver (prakritiops.db)"]
    end

    subgraph ML["Hyperlocal ML & Telemetry Engine (ml-engine/)"]
        OM["Open-Meteo Weather, Soil & AQI + Offline Fallback"]
        MA["Model A: RandomForest Severity + GradientBoosting Risk Score"]
        MB["Model B: IsolationForest + Physics Rules + Spatial Neighbor Check"]
        KG["Optional Kaggle XGBoost Heatwave Adapter (heatwave.ubj)"]
    end

    O & C -->|HTTPS REST / Offline Sync| F
    D -->|Approve / Edit / Reject / Simulate| F
    F --> G
    G <-->|SQLite Checkpoints & Audit Logs| S
    F <-->|Reports, Alerts & 30m Nearby Help| S
    F --> B
    B --> OM
    OM --> MA & MB & KG
    MA & MB & KG -->|Normalized HazardSignal| B
```

### LangGraph Human-in-the-Loop Flow

```mermaid
flowchart LR
    Start(["HazardSignal Input"]) --> Ingest["ingest_and_assess"]
    Ingest --> Playbook["playbook_generator (EN / HI / MR <=3 Steps)"]
    Playbook --> Gate{"routing_gate"}
    Gate -- "severity_tier == ROUTINE" --> Auto["auto_publish_node"]
    Auto --> End1(["Published to Everyday Safety"])
    Gate -- "severity_tier == EMERGENCY" --> Pause["HITL Interrupt (interrupt_before broadcast_node)"]
    Pause --> Decision{"Human Coordinator Decision"}
    Decision -- "APPROVE / EDIT" --> Broadcast["broadcast_node -> APPROVED + Audit Log"]
    Decision -- "REJECT (False Alarm)" --> Reject["broadcast_node -> REJECTED + Audit Log"]
```

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend & PWA** | React 19, React Router 7, Vite 6, Tailwind CSS v4, Leaflet + React-Leaflet 5, Lucide Icons, Dexie (IndexedDB), `vite-plugin-pwa` (Workbox) |
| **Agent & API** | Python 3.11+, FastAPI, Uvicorn, Pydantic v2 (`extra="forbid"` strict contracts), LangGraph, `langgraph-checkpoint-sqlite`, SQLite (WAL mode) |
| **ML Engine** | scikit-learn (`RandomForestClassifier`, `GradientBoostingRegressor`, `IsolationForest`), XGBoost, Joblib, Pandas, NumPy, SciPy, httpx |
| **Telemetry & Maps** | Open-Meteo Forecast & Air Quality APIs (no API key needed), Esri `World_Topo_Map` keyless raster tiles, Browser Geolocation & Web Speech API |

---

## Quick Start

### 1. Prerequisites

- **Python** 3.11+
- **Node.js** 18+ and `npm`

### 2. Install Dependencies

From the repository root:

```bash
# Backend + ML dependencies
pip install -r backend/requirements.txt

# Frontend dependencies
cd frontend
npm install
cd ..
```

*(Optional)* Retrain the bundled ML models and regenerate `ml-engine/artifacts/metrics.json`:

```bash
python ml-engine/train_models.py
```

### 3. One-Click Startup (Windows)

Run the bundled batch launcher to install missing frontend modules (if needed), boot FastAPI (`:8000`) and Vite (`:5173`) bound on `0.0.0.0` (local + LAN access), and open your browser:

```bat
start-demo.bat
```

Or via PowerShell:

```powershell
.\start-demo.ps1
```

### 4. Manual Startup (Cross-Platform)

Open two terminals from the project root:

```bash
# Terminal 1 — FastAPI Backend & LangGraph HITL Server
python -m uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000
```

```bash
# Terminal 2 — Vite React PWA Dev Server
cd frontend
npm run dev -- --host 0.0.0.0 --port 5173
```

Then open:
- **Start Here (Overview)**: `http://localhost:5173/`
- **Citizen Safety Map PWA**: `http://localhost:5173/citizen`
- **Coordinator Command Center**: `http://localhost:5173/coordinator`
- **Backend Health Check**: `http://localhost:8000/health`

> [!TIP]
> **Geolocation Note**: Browsers allow `navigator.geolocation` over `http://localhost:5173` / `http://127.0.0.1:5173` (or HTTPS). Over plain HTTP LAN IPs, the map gracefully defaults to central Mumbai (`19.0760, 72.8777`).

---

## Testing & Verification

Run the full backend, HITL checkpointing, Nearby Help Radio, and ML test suite (29 tests):

```bash
python -m pytest tests/ ml-engine/tests/ -v
```

Verify the production frontend PWA bundle and service worker (`frontend/dist/sw.js`):

```bash
cd frontend
npm run build
```

---

## API Reference (`backend/main.py`)

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/health` | Service health check |
| `POST` | `/api/trigger-cycle` | Fetch live Open-Meteo signals for a region and score via ML + LangGraph |
| `POST` | `/api/chaos-simulate` | Inject deterministic test scenarios (`mumbai_flash_flood`, `mumbai_false_alarm`, `mumbai_heat_humidity`, `maharashtra_water_crisis`, etc.) |
| `GET` | `/api/daily-status` | Live or cached Everyday Safety metrics + resident/commuter tips (`EN`/`HI`/`MR`) |
| `GET` | `/api/pending-approvals` | List paused `EMERGENCY` drafts waiting at the HITL gate |
| `POST` | `/api/decide` | Resume paused LangGraph thread with `APPROVE`, `EDIT`, or `REJECT` |
| `GET` | `/api/alerts/live` | Public `APPROVED` and `AUTO_PUBLISHED` alerts for Citizens |
| `GET` | `/api/audit-log` | Full coordinator and automated routing decision log |
| `POST` | `/api/citizen/report` | Idempotent citizen hazard report / `"IM_SAFE"` check-in / opt-in SOS submission |
| `GET` | `/api/citizen/reports` | Citizen reports feed for coordinator triage (exact GPS stripped) |
| `POST` | `/api/citizen/convert-advisory` | Convert a resident hazard report into a published Commuter Advisory |
| `GET` | `/api/citizen/nearby-help` | Active coarsened (~111m) nearby SOS requests within `radius_m` (max 5 km, 30-min TTL) |
| `POST` | `/api/citizen/nearby-help/{request_id}/respond` | Idempotent neighbor/coordinator response counter increment |

---

## Repository Structure

```text
PrakritiOps/
├── backend/                  # FastAPI app, LangGraph HITL graph, SQLite store & ML bridge
│   ├── graph.py              # StateGraph with SqliteSaver & interrupt_before=['broadcast_node']
│   ├── main.py               # FastAPI endpoints & service lifecycle
│   ├── ml_bridge.py          # Translates ml-engine output into backend HazardSignal contract
│   ├── playbooks.py          # <=3-step multilingual EN/HI/MR resident & commuter templates
│   ├── schemas.py            # Strict Pydantic v2 data contracts
│   └── store.py              # SQLite persistence (alerts, audits, reports, nearby_help)
├── ml-engine/                # Hyperlocal ML scoring, anomaly detection & weather fetcher
│   ├── config.py             # Monitored wards, feature schema & fallback baselines
│   ├── data_fetcher.py       # Open-Meteo Weather/AQI + CPCB NAQI + offline fallbacks
│   ├── kaggle_models.py      # Optional XGBoost ERA5 heatwave adapter (artifacts/kaggle/)
│   ├── risk_model.py         # Model A (RF + GBR) + Model B (IsolationForest + rules)
│   ├── service.py            # Python API & standalone ML microservice
│   ├── train_models.py       # Model training & artifact generation script
│   └── artifacts/            # Pre-trained .joblib / .ubj models & metrics.json
├── frontend/                 # React 19 + Vite + Leaflet offline-first PWA
│   ├── vite.config.js        # PWA manifest & Workbox offline runtime caching
│   └── src/
│       ├── App.jsx           # Responsive shell, skip link & simulated offline toggle
│       ├── OverviewPage.jsx  # Start Here page with live Mumbai map & 3-min demo guide
│       ├── api/              # Coordinator API client & fallback demo payloads
│       ├── citizen/          # Map-first mobile UI, AlertsTab, SosTab, ReportTab & Dexie DB
│       └── coordinator/      # ApprovalQueue, RiskMap, AuditLog & BulletinExporter
├── tests/                    # Backend HITL, ML bridge & Nearby Help privacy tests
├── ARCHITECTURE.md           # Detailed system, ML, LangGraph & privacy architecture docs
├── start-demo.bat            # Windows 1-click local + LAN launcher
└── start-demo.ps1            # PowerShell launcher script
```

---

## 3-Minute Demo Flow

1. **Everyday Safety & Live Map (`/`)**: Start on the Overview page to inspect the live Mumbai map centered on your browser's current location, then click **Launch Citizen Safety Map** (`/citizen`) to view today's Ward Risk score, AQI/heat metrics, multilingual voice playback, and nearest cached shelters.
2. **False-Alarm Catch vs. Real Flood (`/coordinator`)**: Open Coordinator Command and click **`1. Test False Alarm (Andheri Sensor)`**. Inspect the LangGraph Agent Decision Trace showing why the 195 mm rain spike at 21% humidity was flagged as a sensor anomaly and paused for human rejection, then click **Reject (False Alarm)**. Next, trigger **`2. Simulate Mumbai Flood (Dadar / Hindmata)`** and click **Approve & Broadcast** (or **Edit & Approve**).
3. **Closed-Loop Field Coordination & Offline Resilience (`/citizen` -> `/coordinator`)**: Tap **Test Offline** in the top navigation bar, submit a ground hazard report (or tap **Check In (I'm Safe)**), verify it queues locally in IndexedDB, then click **Go Online** to watch it auto-sync to Coordinator Command—where one click converts it into a Commuter Advisory and exports a copy-ready WhatsApp bulletin.
