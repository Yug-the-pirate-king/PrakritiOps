# PrakritiOps — Hackathon Execution Plan (`plan.md`)

## 1. Mission & Problem Statement Alignment
**Project Name:** **PrakritiOps**  
**One-Liner:** A web-based, offline-first **Human-in-the-Loop (HITL) Agentic AI** platform that turns hyperlocal climate risks (Delhi/North India heatwaves, flash floods, AQI spikes; North Maharashtra drought & water scarcity) into coordinated, panic-proof action—while keeping human coordinators in full control of critical decisions.

### Why Our Architecture Wins
Every single component we are building maps 1-to-1 to a failure point in the Problem Statement:
1. **Hyperlocal Risk + ML Filtering** → Stops city-wide generic alerts and flags sensor false alarms *before* they cause panic.
2. **LangGraph HITL Approval Gate (`interrupt_before`)** → Guarantees AI **never** broadcasts mass emergency warnings without a human coordinator clicking **Approve / Edit / Reject**.
3. **Role-Based 3-Step Action Cards (Hindi / Marathi / English + Voice)** → Fixes "one-way alerts that are hard to understand in a moment of panic."
4. **Offline-First PWA + IndexedDB Sync + SOS Kit** → Keeps residents safe even when mobile networks drop during storms or floods.

---

## 2. Team Roles & Workload Split

| Team Member | Role & Ownership | Primary Folder | Reference Repos to Borrow From |
| :--- | :--- | :--- | :--- |
| **You (Lead)** *(Heavy Workload + Antigravity)* | **System Architect, LangGraph HITL Backend, API Contracts, Chaos Simulator, RAG Playbooks & Final Integration** | `backend/` & root repo setup | `floodops-multi-agent-system`, `UniEmployee`, `weatherwise` |
| **Shreya** *(Antigravity)* | **ML Risk & False-Alarm Engine + Live Weather/AQI Data Ingestion** | `ml-engine/` | `Hyperlocal-Climate-Platform`, `VAYORA`, `JalRakshak-AI` |
| **Dishank** | **Citizen & Commuter Offline-First PWA** (Action Cards, Hindi/Marathi, Voice, Offline SOS & Sync Queue) | `frontend/src/citizen/` | `HeatShield`, `sos-signal` |
| **Krish** | **Coordinator Command Center** (HITL Approval Queue, Live Ward Map, Audit Trail & WhatsApp Export) | `frontend/src/coordinator/` | `HeatShield`, `ReliefNet`, `LifeLink` |

> **Why this split works:** Each person owns a separate folder and communicates strictly through a shared JSON API contract. Dishank and Krish can generate files and push to GitHub on their own branches without ever colliding with each other or breaking the backend.

---

## 3. Repository Structure (Set Up First)

```text
PrakritiOps/
├── backend/                  # [YOU] FastAPI + LangGraph HITL Engine + SQLite Checkpointer
│   ├── main.py               # FastAPI routes (alerts, approve/reject, chaos simulator, sync)
│   ├── graph.py              # LangGraph state machine with interrupt_before=["broadcast_node"]
│   ├── playbooks.py          # NDMA / Heat Action Plan / Flood / Drought structured rules
│   ├── schemas.py            # Shared Pydantic models (API Contract)
│   └── requirements.txt
├── ml-engine/                # [SHREYA] Risk Scoring, Anomaly/False-Alarm Filter & Live APIs
│   ├── data_fetcher.py       # Open-Meteo (Weather/Heat/Flood/Soil) + OpenAQ fetcher
│   ├── risk_model.py         # ML severity classifier + false-alarm confidence scorer
│   └── service.py            # Clean Python function / FastAPI endpoint called by backend
├── frontend/                 # [DISHANK + KRISH] React + Vite + Tailwind + vite-plugin-pwa
│   ├── src/
│   │   ├── citizen/          # [DISHANK] Offline PWA, Action Cards, Voice, SOS/Morse, IndexedDB
│   │   ├── coordinator/      # [KRISH] Map, HITL Pending Queue, Approve/Edit/Reject, Audit Log
│   │   └── api/              # [YOU] Shared API client connecting frontend to FastAPI
│   └── vite.config.js        # PWA Service Worker config
└── plan.md                   # This file
```

---

## 4. Detailed Step-by-Step Plan (With "WHY" for Every Step)

### PHASE 1: Setup & API Contract (Hours 0–2)

#### **You (Lead):**
1. **Initialize the `PrakritiOps` GitHub repo** with the folder structure above and create 4 branches: `main`, `dev-backend`, `dev-ml`, `dev-citizen`, `dev-coordinator`.
   * **Why:** Prevents merge conflicts when 4 people push generated files rapidly.
2. **Write `backend/schemas.py`** defining the exact JSON format for:
   * `HazardSignal` (input from Shreya's ML engine: `location`, `hazard_type`, `severity_tier`, `confidence_score`, `is_false_alarm_risk`, `raw_metrics`).
   * `DraftAlert` (output from LangGraph to Krish's dashboard: `thread_id`, `status`, `ward`, `resident_steps`, `commuter_steps`, `coordinator_steps`, `hindi_summary`, `marathi_summary`).
   * `HumanDecision` (input from Krish's dashboard: `thread_id`, `action` = `APPROVE | EDIT | REJECT`, `edited_text`, `coordinator_name`, `reason`).
   * **Why:** Once this contract is locked in Hour 1, Shreya, Dishank, and Krish can build in parallel using mock JSON that matches the real backend 100%.

#### **Shreya (ML Engine):**
1. **Build `ml-engine/data_fetcher.py`** using free, no-key-needed **Open-Meteo APIs** for 2 demo regions:
   * **Delhi / North India:** Temperature, Heat Index, Precipitation (flash flood), Air Quality (AQI).
   * **North Maharashtra (e.g., Jalgaon / Nashik):** Soil moisture, evapotranspiration, rainfall deficit (drought/water scarcity).
   * **Why:** Judges love real, live data for the exact two regions named in the Problem Statement.

#### **Dishank & Krish (Frontend Setup):**
1. **Dishank:** Initialize Vite + React + Tailwind + `vite-plugin-pwa` + `dexie` (IndexedDB) inside `frontend/`. Push the base template so Krish can pull it.
   * **Why:** Setting up the PWA Service Worker on Hour 1 guarantees offline mode works smoothly instead of breaking at the last minute.
2. **Krish:** Pull `frontend/`, install `leaflet` (or `react-leaflet`) and `lucide-react`, and set up the basic routing (`/citizen` for Dishank, `/coordinator` for Krish).
   * **Why:** Clean route separation means Dishank and Krish never edit the same `.jsx` files.

---

### PHASE 2: Core Engine Build (Hours 2–10)

#### **You (Lead — Heaviest Lift):**
1. **Build the LangGraph Multi-Agent Workflow (`backend/graph.py`)** inspired by `floodops-multi-agent-system` and `UniEmployee`:
   * **Node 1 (`ingest_and_assess`):** Calls Shreya's ML engine to get hazard severity (`ROUTINE` vs `EMERGENCY`) and confidence score.
   * **Node 2 (`playbook_generator`):** Uses Gemini/Groq + `backend/playbooks.py` (NDMA/HAP rules from `HeatShield`) to generate **3-step, zero-jargon checklists** for Residents, Commuters, and Coordinators in English, Hindi, and Marathi.
   * **Node 3 (`routing_gate`):**
     * If `ROUTINE` (e.g., mild AQI or daily heat tip) → auto-publishes to Citizen feed.
     * If `EMERGENCY` (e.g., Flash Flood, 46°C Heatwave, Acute Water Cut) → **PAUSES execution via `interrupt_before=["broadcast_node"]`** and saves state to SQLite.
   * **Node 4 (`broadcast_node`):** Runs *only* after a human coordinator resumes the graph via API; publishes the approved alert and logs an immutable **Audit Trace**.
   * **Why:** This is the literal heart of the Problem Statement—turning risk into practical action while keeping humans strictly in control of critical decisions.
2. **Build `backend/main.py` (FastAPI)** with endpoints:
   * `POST /api/trigger-cycle` (runs live check)
   * `POST /api/chaos-simulate` (injects a synthetic Delhi Flash Flood, False-Alarm Sensor Spike, or North Maharashtra Water Emergency for the live demo)
   * `GET /api/pending-approvals` (feeds Krish's HITL queue)
   * `POST /api/decide` (resumes LangGraph with Approve / Edit / Reject)
   * `GET /api/alerts/live` (feeds Dishank's Citizen PWA)
   * `POST /api/citizen/report` (receives offline-synced SOS / "Road Blocked" reports from Dishank's PWA and feeds them back into the next agent cycle)
   * **Why:** The Chaos Simulator guarantees a 100% reliable live demo even if real-world weather in Delhi/Maharashtra is calm during judging.

#### **Shreya (ML Models):**
1. **Build `ml-engine/risk_model.py`** with two focused, high-impact ML models:
   * **Model A — Multi-Hazard Severity Classifier:** Takes temperature, humidity, rainfall rate, AQI, and soil moisture to classify risk (`Low / Moderate / High / Critical`) and output a normalized **0–100 Hyperlocal Risk Score**.
   * **Model B — False-Alarm / Anomaly Detector (Isolation Forest or Confidence Scorer):** Flags sudden, single-sensor spikes that don't match neighboring metrics (e.g., a broken flood sensor reporting 200mm rain when humidity is 20%) and outputs `false_alarm_warning: true`.
   * **Why:** Directly solves the Problem Statement's warning that *"relying on fully automated AI... risks false alarms, panic, and wasted resources."* When Shreya's model flags a false alarm, Krish's dashboard highlights it in yellow so the human coordinator can **Reject** it live in front of the judges!
2. **Expose `predict_risk(location_data)`** cleanly and push to `dev-ml` so you can import it directly into `backend/graph.py`.

#### **Dishank (Citizen & Commuter Offline PWA):**
1. **Build the Role & Language Header (`frontend/src/citizen/CitizenApp.jsx`):**
   * 1-tap switcher: **Resident** vs. **Commuter** (changes the 3-step checklist dynamically).
   * 1-tap language toggle: **English / हिंदी / मराठी**.
   * **Why:** Commuters need route/shelter advice; residents need home/water/cooling advice. Regional language removes panic friction.
2. **Build Panic-Proof Action Cards (borrow UX from `HeatShield` & `weatherwise`):**
   * High-contrast cards, max 3 short bullet points, big icons, and a **"Listen (Voice)" button** using the browser's built-in `window.speechSynthesis` (Web Speech API).
   * **Why:** In a moment of panic, people can't read paragraphs—listening to 3 clear steps saves lives.
3. **Build Offline-First Storage & SOS Kit (borrow from `sos-signal`):**
   * Cache the latest approved alerts + local shelter list in **IndexedDB (`dexie`)** so reloading with **Network = Offline** still shows everything.
   * Add a **"Zero-Network SOS Mode"** tab: 1-tap India emergency numbers (`112`, `1078` NDMA, `108`), visual SOS/Morse flasher, and an **"I'm Safe / Report Hazard"** form that saves to an offline queue and auto-syncs when internet returns.
   * **Why:** Directly proves the *"especially when mobile networks are unreliable"* requirement during the live demo.

#### **Krish (Coordinator Command Center):**
1. **Build the Live Hyperlocal Risk Map (`frontend/src/coordinator/RiskMap.jsx`):**
   * Interactive Leaflet map centered on **Delhi NCR** and **North Maharashtra (Nashik/Jalgaon)** with toggleable region buttons.
   * Color-coded ward risk markers + citizen ground-truth pins synced from Dishank's PWA.
   * **Why:** Gives coordinators instant situational awareness instead of scattered WhatsApp messages.
2. **Build the HITL Approval Queue (`frontend/src/coordinator/ApprovalQueue.jsx`):**
   * Displays every LangGraph-paused emergency alert as a **Decision Card** showing: Hazard Type, Shreya's ML Confidence Score, False-Alarm Flag (if any), and the AI-drafted 3-step plan.
   * Three prominent buttons: **Approve & Broadcast**, **Edit & Approve** (inline text box), and **Reject (False Alarm)**.
   * **Why:** Visually proves to judges that humans—not runaway AI—hold the launch key.
3. **Build the Audit Log & WhatsApp Bulletin Exporter (`frontend/src/coordinator/AuditLog.jsx`):**
   * Table showing every AI draft, who approved/rejected it, timestamp, and reason.
   * **"Copy WhatsApp Bulletin"** button (inspired by `HeatShield`) that formats the approved alert for instant sharing in local RWA/community groups.
   * **Why:** Bridges our web app with how Indian communities actually share alerts today.

---

### PHASE 3: Integration & End-to-End Testing (Hours 10–15)

#### **You (Lead) + Everyone:**
1. **Merge `dev-ml` into `dev-backend`:** Connect Shreya's `risk_model.py` into LangGraph Node 1. Test both live Open-Meteo data and the Chaos Simulator.
2. **Wire `frontend/src/api/`:** Replace Dishank's and Krish's mock JSON with live `fetch()` calls to FastAPI.
3. **Run the Offline Stress Test:** Open Chrome DevTools → Network → **Offline**. Verify Dishank's Citizen PWA reloads cleanly, plays voice audio, and queues a *"Underpass Flooded"* report that automatically appears on Krish's map when Network is turned back **Online**.

---

### PHASE 4: Polish & Pitch Prep (Hours 15–18)

1. **You:** Record a 90-second backup demo video (in case hackathon Wi-Fi dies) and prepare the architecture slide.
2. **Shreya:** Prepare 1 slide showing ML model metrics + how the False-Alarm Detector prevents wasted resources.
3. **Dishank & Krish:** Polish mobile responsiveness (Citizen view) and widescreen layout (Coordinator view) + add a clear **"ONLINE / OFFLINE CACHED"** status badge.

---

## 5. GitHub Workflow Rules (For Dishank & Krish)

To keep the repo clean and avoid breaking each other's code:
1. **Never push directly to `main`.** Always work on your assigned branch (`dev-citizen`, `dev-coordinator`, `dev-ml`, `dev-backend`).
2. **Before starting work:** Run `git pull origin main` to get the latest updates.
3. **After generating/testing files:**
   ```bash
   git add .
   git commit -m "feat(citizen): add offline SOS mode and Hindi toggle"
   git push origin dev-citizen
   ```
4. **Open a Pull Request (PR)** on GitHub → Tag **You (Lead)** to review and merge into `main`.

---

## 6. Winning 3-Minute Live Demo Script

* **0:00–0:40 (Live Day-to-Day Mode):** Show **PrakritiOps** pulling live Open-Meteo data for **Delhi** and **North Maharashtra** with Shreya's ML Risk Scores.
* **0:40–1:30 (HITL + False-Alarm Prevention):** Trigger a **False-Alarm Sensor Spike** via the Chaos Simulator → Shreya's ML flags low confidence → LangGraph pauses → Coordinator clicks **Reject (False Alarm)** on Krish's dashboard. Zero panic, logged in Audit Trail.
* **1:30–2:15 (Real Emergency Approval):** Trigger a **Delhi Flash Flood / 46°C Heatwave** → LangGraph drafts 3-step Resident & Commuter checklists → Coordinator edits 1 line and clicks **Approve & Broadcast**.
* **2:15–3:00 (Offline-First Citizen Proof):** Switch Chrome DevTools to **Offline** → Reload Dishank's Citizen PWA → Approved Hindi/Marathi 3-step card + Voice Read-Aloud + SOS Kit still work → Submit an offline *"Road Flooded"* report → Turn network **Online** → Watch it auto-sync onto Krish's Coordinator Map.