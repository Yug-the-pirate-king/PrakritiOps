# Citizen & Commuter Offline-First PWA — owner: Dishank

## Run
```bash
cd frontend
npm install
npm run dev            # http://localhost:5173  (/api is proxied to FastAPI on :8000)
```
No backend yet? It falls back to demo data automatically. To force demo mode:
`VITE_USE_MOCK=true npm run dev`

Test offline properly (service worker only fully works on a build):
```bash
npm run build && npm run preview   # http://localhost:4173
```
Chrome DevTools → Network → **Offline** → reload. Cards, voice and SOS still work.

## What's built
| Feature | File |
|---|---|
| Role (Resident / Commuter) + language (EN / हिंदी / मराठी) + area switcher, ONLINE / OFFLINE badge | `components/Header.jsx` |
| Panic-proof 3-step action cards, severity colours, **Listen** button (Web Speech API, Marathi → Hindi voice fallback) | `components/ActionCard.jsx` |
| Alerts list sorted by severity + nearby safe places | `components/AlertsTab.jsx` |
| Zero-network SOS: tap-to-call 112 / 108 / 1078 / 101, **I'm Safe**, SOS Morse flasher (screen + vibration + beep, keeps screen awake) | `components/SosTab.jsx` |
| Hazard report form (GPS location works without data) → offline queue → auto-sync when network returns | `components/ReportTab.jsx` |
| IndexedDB (Dexie): cached alerts, shelters, report queue | `lib/db.js` |
| Offline-first data hooks, polling, sync queue | `lib/hooks.js` |
| All UI text in 3 languages | `lib/i18n.js` |
| Backend calls (only file that talks to FastAPI) | `lib/citizenApi.js` |
| Demo alerts + shelters (shaped like `DraftAlert`) | `mock/mockAlerts.js` |

PWA / service worker config is in `frontend/vite.config.js`.

## API contract used (confirm with Lead)
**GET `/api/alerts/live`** → array (or `{alerts, shelters}`) of `DraftAlert`. Only `status: "APPROVED"` is shown.
Uses: `thread_id, status, ward, resident_steps, commuter_steps, hindi_summary, marathi_summary`.
Optional extras the UI uses if present: `region` (`DELHI` | `MAHARASHTRA`), `hazard_type` (`HEATWAVE` | `FLASH_FLOOD` | `AQI` | `DROUGHT`), `severity_tier` (`Low` | `Moderate` | `High` | `Critical`), `english_summary`, `approved_at`, `approved_by`.

Steps can be `["a","b","c"]` (English only) **or** `{ "en": [...], "hi": [...], "mr": [...] }` — the second is better, so ask Lead to have the LLM return steps in all 3 languages.

**POST `/api/citizen/report`** body:
```json
{ "client_id": "uuid", "created_at": "ISO time", "type": "UNDERPASS_FLOODED",
  "region": "DELHI", "ward": "Ward 12", "note": "...", "lat": 28.65, "lng": 77.19,
  "role": "commuter", "language": "mr" }
```
`type` ∈ `ROAD_FLOODED, UNDERPASS_FLOODED, TREE_FALLEN, HEAT_ILLNESS, WATER_SHORTAGE, SMOKE_FIRE, IM_SAFE`.
`client_id` lets the backend ignore duplicates if a report is retried.

## Notes for teammates
- **Krish:** `src/App.jsx` currently renders `<CitizenApp />`. Add your routing there (`/citizen`, `/coordinator`).
- **Lead:** when `src/api/` is ready, only `lib/citizenApi.js` needs to change.
- Wards / shelters in `mock/` are illustrative demo data, not real locations.
