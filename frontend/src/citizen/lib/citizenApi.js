// Citizen-side calls to the FastAPI backend.
// NOTE for Lead: when `frontend/src/api/` (shared client) is ready, swap these
// two fetch calls to use it — the rest of the Citizen PWA only uses the
// functions exported here, so nothing else needs to change.
import { MOCK_ALERTS, MOCK_SHELTERS } from '../mock/mockAlerts.js'

const API_BASE = import.meta.env.VITE_API_BASE || '' // '' -> same origin (/api proxied in dev)
export const FORCE_MOCK = import.meta.env.VITE_USE_MOCK === 'true'

async function fetchWithTimeout(url, opts = {}, ms = 5000) {
  const ctrl = new AbortController()
  const id = setTimeout(() => ctrl.abort(), ms)
  try {
    return await fetch(url, { ...opts, signal: ctrl.signal })
  } finally {
    clearTimeout(id)
  }
}

/** Accept steps as string[] or {en,hi,mr}; always return {en,hi,mr} arrays (max 3). */
function normalizeSteps(steps) {
  if (!steps) return { en: [], hi: [], mr: [] }
  if (Array.isArray(steps)) {
    // English-only steps: show them for every language; the hi/mr summary is shown above them.
    const en = steps.slice(0, 3)
    return { en, hi: en, mr: en }
  }
  return {
    en: (steps.en || []).slice(0, 3),
    hi: (steps.hi || steps.en || []).slice(0, 3),
    mr: (steps.mr || steps.hi || steps.en || []).slice(0, 3),
  }
}

export function normalizeAlert(a) {
  return {
    thread_id: a.thread_id,
    status: a.status || 'APPROVED',
    region: (a.region || 'DELHI').toUpperCase(),
    ward: a.ward || '',
    hazard_type: (a.hazard_type || 'HEATWAVE').toUpperCase(),
    severity_tier: a.severity_tier || 'High',
    approved_at: a.approved_at || new Date().toISOString(),
    approved_by: a.approved_by || '',
    summary: {
      en: a.english_summary || a.summary || '',
      hi: a.hindi_summary || a.english_summary || '',
      mr: a.marathi_summary || a.hindi_summary || a.english_summary || '',
    },
    resident_steps: normalizeSteps(a.resident_steps),
    commuter_steps: normalizeSteps(a.commuter_steps),
  }
}

/** GET /api/alerts/live -> { alerts, shelters, isDemo } */
export async function fetchLiveAlerts() {
  if (FORCE_MOCK) {
    return { alerts: MOCK_ALERTS.map(normalizeAlert), shelters: MOCK_SHELTERS, isDemo: true }
  }
  const res = await fetchWithTimeout(`${API_BASE}/api/alerts/live`)
  if (!res.ok) throw new Error(`alerts/live ${res.status}`)
  const data = await res.json()
  // Backend may return a bare array or { alerts, shelters }.
  const alerts = Array.isArray(data) ? data : data.alerts || []
  const shelters = Array.isArray(data) ? null : data.shelters || null
  return {
    alerts: alerts.filter((a) => (a.status || 'APPROVED') === 'APPROVED').map(normalizeAlert),
    shelters: shelters ?? MOCK_SHELTERS, // until backend serves shelters
    isDemo: false,
  }
}

export function getMockData() {
  return { alerts: MOCK_ALERTS.map(normalizeAlert), shelters: MOCK_SHELTERS, isDemo: true }
}

/** POST /api/citizen/report — one queued report. Throws on failure so the queue keeps it. */
export async function postCitizenReport(report) {
  if (FORCE_MOCK) {
    await new Promise((r) => setTimeout(r, 300))
    return { ok: true, mock: true }
  }
  const res = await fetchWithTimeout(`${API_BASE}/api/citizen/report`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(report),
  })
  if (!res.ok) throw new Error(`citizen/report ${res.status}`)
  return res.json().catch(() => ({ ok: true }))
}
