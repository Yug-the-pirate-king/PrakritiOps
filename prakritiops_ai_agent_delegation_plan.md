# PrakritiOps — AI Agent Delegation Plan (`OpenCode` vs. `Antigravity`)

This document defines how to run **OpenCode** (terminal-first coding agent) and **Antigravity** (agentic IDE with browser/preview & multi-file orchestration) in parallel so you ship **PrakritiOps** at 2x speed with zero file collisions.

---

## 1. Core Division of Labor (Why Each Agent Gets What)

| AI Agent | Strengths | Assigned Territory (Strict Lock) | Tasks |
| :--- | :--- | :--- | :--- |
| **OpenCode** *(Terminal / CLI Agent)* | Fast headless Python/FastAPI scripting, reading/extracting code from `resorece folder/`, running `pytest`/`uvicorn`, git branch management. | `backend/` & `ml-engine/` | 1. Scaffold `backend/schemas.py` (API contract)<br>2. Build LangGraph HITL state machine (`backend/graph.py`)<br>3. Port NDMA/HAP playbooks from `resorece folder/HeatShield`<br>4. Build FastAPI endpoints + Chaos Simulator (`backend/main.py`)<br>5. Help Shreya build & test `ml-engine/` |
| **Antigravity** *(Agentic IDE + Browser)* | Visual UI generation, full-stack wiring, live browser preview, PWA Service Worker debugging, and Chrome Offline Mode verification. | `frontend/` & End-to-End Integration | 1. Scaffold Vite + React + Tailwind + `vite-plugin-pwa` + `dexie`<br>2. Generate `frontend/src/api/` client from `backend/schemas.py`<br>3. Build/polish Coordinator HITL Dashboard & Citizen Offline PWA<br>4. Visually test **Offline Mode**, **Voice Read-Aloud**, and **Approve/Reject** flows in browser |

> **Golden Rule (Zero Collisions):**
> * **OpenCode** NEVER edits files inside `frontend/`.
> * **Antigravity** NEVER edits files inside `backend/` or `ml-engine/` (it only *reads* `backend/schemas.py` to stay synced on the API contract).

---

## 2. Parallel Execution Schedule

### Wave 1: Lock the Contract & Base Scaffolds (First 45 Minutes)

#### Run in **OpenCode** (Terminal — inside `C:\Users\meena shah\Desktop\PrakritiOps`)
> **Prompt 1 (API Contract + Backend Skeleton):**
> "Create `backend/schemas.py`, `backend/playbooks.py`, and `backend/requirements.txt`.
> In `schemas.py`, define Pydantic v2 models for:
> 1. `HazardSignal` (location, region: 'delhi'|'north_maharashtra', hazard_type, severity_tier: 'ROUTINE'|'EMERGENCY', risk_score: 0-100, confidence_score: 0-1, is_false_alarm_risk: bool, raw_metrics: dict).
> 2. `DraftAlert` (thread_id, status: 'PENDING_APPROVAL'|'APPROVED'|'REJECTED'|'AUTO_PUBLISHED', ward, hazard_type, resident_steps: list[str], commuter_steps: list[str], coordinator_steps: list[str], hindi_summary: str, marathi_summary: str, ml_confidence: float, is_false_alarm_risk: bool).
> 3. `HumanDecision` (thread_id, action: 'APPROVE'|'EDIT'|'REJECT', edited_resident_steps: list[str]|None, coordinator_name: str, reason: str).
> 4. `CitizenReport` (id, ward, report_type: 'SOS'|'ROAD_BLOCKED'|'WATER_SHORTAGE'|'SAFE', note: str, created_offline: bool, timestamp: str).
> Reference `resorece folder/HeatShield` to extract real NDMA/Heat Action Plan 3-step checklists into `backend/playbooks.py`."

#### Run in **Antigravity** (Simultaneously)
> **Prompt 1 (Frontend PWA Base + Shared API Client):**
> "Initialize a React + Vite + Tailwind CSS app inside `frontend/` with `vite-plugin-pwa`, `dexie`, `leaflet`, `react-leaflet`, and `lucide-react`.
> Configure `vite.config.js` so the app works 100% offline as a PWA (caching app shell and static assets).
> Set up two clean routes: `/citizen` (for Dishank) and `/coordinator` (for Krish), plus a top switcher bar with an **ONLINE / OFFLINE CACHED** status pill.
> Read `backend/schemas.py` and create `frontend/src/api/client.js` with mock fallbacks so both frontends work immediately even before the backend is running."

---

### Wave 2: Core Agentic HITL Brain + ML Engine (Hours 1–5)

#### Run in **OpenCode** (Your Main Backend Work)
> **Prompt 2 (LangGraph HITL State Machine):**
> "Inspect `resorece folder/floodops-multi-agent-system` and `resorece folder/UniEmployee` for LangGraph checkpointing patterns.
> Build `backend/graph.py` using LangGraph with a local SQLite checkpointer (`SqliteSaver`) and 4 nodes:
> 1. `ingest_and_assess`: accepts a `HazardSignal`.
> 2. `playbook_generator`: uses Gemini/Groq (with a clean fallback to `backend/playbooks.py` if API key is missing) to generate max 3-step, zero-jargon checklists for Residents, Commuters, and Coordinators in English, Hindi, and Marathi.
> 3. `routing_gate`: if `severity_tier == 'ROUTINE'`, route to `auto_publish_node`; if `EMERGENCY`, pause BEFORE `broadcast_node` using `interrupt_before=['broadcast_node']`.
> 4. `broadcast_node`: publishes the human-approved alert and appends an immutable entry to an SQLite `audit_logs` table."

> **Prompt 3 (FastAPI Server + Chaos Simulator):**
> "Build `backend/main.py` with CORS enabled for `localhost:5173`. Implement:
> - `POST /api/trigger-cycle` (calls `ml-engine` live data)
> - `POST /api/chaos-simulate` (accepts `scenario`: `'delhi_flash_flood'`, `'delhi_false_alarm'`, or `'maharashtra_water_crisis'` and runs it through `graph.py`)
> - `GET /api/pending-approvals` (returns all LangGraph threads currently paused at `broadcast_node`)
> - `POST /api/decide` (takes `HumanDecision`, updates LangGraph state if edited, and resumes or rejects the thread)
> - `GET /api/alerts/live` (returns approved/auto-published alerts)
> - `GET /api/audit-log` (returns all human decisions)
> - `POST /api/citizen/report` (stores synced offline citizen reports)
> Run `uvicorn backend.main:app --reload` and verify all endpoints with a quick curl/pytest script."

#### Run in **Antigravity** (Shreya's ML Workspace — `dev-ml` branch)
> **Prompt 2 (Live Data + False-Alarm ML Models):**
> "Inside `ml-engine/`, create:
> 1. `data_fetcher.py`: fetches free live Open-Meteo weather, precipitation, soil moisture, and Air Quality data for Delhi NCR (28.6139, 77.2090) and Jalgaon, North Maharashtra (21.0077, 75.5626).
> 2. `risk_model.py`: builds a scikit-learn `RandomForestClassifier` (or clean rule+ML hybrid trained on synthetic Indian climate data) for `risk_score` (0-100) + `severity_tier`, AND an `IsolationForest` anomaly detector that flags inconsistent single-sensor spikes with `is_false_alarm_risk = True` and lowers `confidence_score`.
> 3. `service.py`: exposes `get_hyperlocal_signal(region: str) -> dict` matching `backend/schemas.py`'s `HazardSignal`."

---

### Wave 3: Full-Stack Integration & Browser Verification (Hours 5–10)

#### Run in **Antigravity** (Visual Wiring + Offline Testing)
> **Prompt 3 (Wire Frontend to FastAPI + Test Demo Flow):**
> "Update `frontend/src/api/client.js` to connect to `http://localhost:8000`.
> In the Coordinator view (`/coordinator`), add a clean **Demo Chaos Simulator** dropdown (Delhi Flash Flood, False-Alarm Sensor Spike, North Maharashtra Water Crisis) so we can trigger the LangGraph HITL queue live during the pitch.
> Verify in the built-in browser:
> 1. Triggering `delhi_false_alarm` shows a yellow **False-Alarm Warning** badge and lets the coordinator click **Reject**.
> 2. Triggering `delhi_flash_flood` pauses in Pending Approvals; clicking **Approve & Broadcast** pushes it to `/citizen`.
> 3. Switching browser network to **Offline** still renders the cached Hindi/Marathi 3-step card, plays Web Speech API voice audio, and queues an offline hazard report in IndexedDB."

#### Run in **OpenCode** (Final Hardening & Tests)
> **Prompt 4 (Smoke Test & Startup Script):**
> "Create a root `start-demo.ps1` PowerShell script that launches the FastAPI backend (`uvicorn`) and Vite frontend (`npm run dev`) in one command, plus a `tests/test_hitl_flow.py` script that verifies Approve, Edit, Reject, and Audit Logging end-to-end."

---

## 3. Handoff Checklist for Dishank & Krish

* **Dishank (`dev-citizen`):** Works only in `frontend/src/citizen/` using `frontend/src/api/client.js`. Borrows SOS/Morse UI from `resorece folder/sos-signal` and field cards from `resorece folder/HeatShield`.
* **Krish (`dev-coordinator`):** Works only in `frontend/src/coordinator/` using `frontend/src/api/client.js`. Builds the Leaflet map, HITL Approval Queue, Audit Log, and WhatsApp Bulletin copy button.
* **You (Lead):** Run **OpenCode** for `backend/` and **Antigravity** to review/merge PRs from Shreya, Dishank, and Krish and run the final browser + offline verification.