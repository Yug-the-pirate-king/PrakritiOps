// Citizen-side calls aligned with the FastAPI backend (`backend/schemas.py`).
import { isNetworkAvailable } from '../../api/client.js';
import { MOCK_ALERTS, MOCK_SHELTERS } from '../mock/mockAlerts.js';

const API_BASE = import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_BASE || '';
export const FORCE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';

const HAZARD_MAP = {
  HEAT: 'HEATWAVE',
  HEATWAVE: 'HEATWAVE',
  FLOOD: 'FLASH_FLOOD',
  FLASH_FLOOD: 'FLASH_FLOOD',
  AIR_QUALITY: 'AQI',
  AQI: 'AQI',
  DROUGHT: 'DROUGHT',
  WATER_SHORTAGE: 'DROUGHT',
  DROUGHT_WATER_SCARCITY: 'DROUGHT',
};

const REPORT_TYPE_MAP = {
  IM_SAFE: 'SAFE',
  SAFE: 'SAFE',
  ROAD_FLOODED: 'ROAD_BLOCKED',
  UNDERPASS_FLOODED: 'ROAD_BLOCKED',
  TREE_FALLEN: 'ROAD_BLOCKED',
  ROAD_BLOCKED: 'ROAD_BLOCKED',
  WATER_SHORTAGE: 'WATER_SHORTAGE',
  HEAT_ILLNESS: 'SOS',
  SMOKE_FIRE: 'SOS',
  SOS: 'SOS',
};

async function fetchWithTimeout(url, opts = {}, ms = 5000) {
  const ctrl = new AbortController();
  const id = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...opts, signal: ctrl.signal });
  } finally {
    clearTimeout(id);
  }
}

/** Accept steps as string[] or {en,hi,mr}; always return {en,hi,mr} arrays (max 3). */
function normalizeSteps(steps, hiSteps, mrSteps) {
  if (!steps) return { en: [], hi: [], mr: [] };
  if (Array.isArray(steps)) {
    const en = steps.slice(0, 3);
    const hi = Array.isArray(hiSteps) && hiSteps.length ? hiSteps.slice(0, 3) : en;
    const mr = Array.isArray(mrSteps) && mrSteps.length ? mrSteps.slice(0, 3) : hi;
    return { en, hi, mr };
  }
  return {
    en: (steps.en || []).slice(0, 3),
    hi: (steps.hi || steps.en || []).slice(0, 3),
    mr: (steps.mr || steps.hi || steps.en || []).slice(0, 3),
  };
}

function normalizeRegion(region) {
  const upper = String(region || 'MUMBAI').toUpperCase();
  if (upper === 'MUMBAI') return 'MUMBAI';
  if (upper === 'NORTH_MAHARASHTRA' || upper === 'MAHARASHTRA') return 'MAHARASHTRA';
  return 'DELHI';
}

function normalizeSeverity(alert) {
  const mlTier = alert.raw_metrics?.ml_severity_tier;
  if (mlTier) return mlTier;
  if (alert.severity_tier === 'EMERGENCY') {
    return (alert.risk_score ?? 80) >= 85 ? 'Critical' : 'High';
  }
  if (alert.severity_tier === 'ROUTINE') {
    return (alert.risk_score ?? 40) >= 35 ? 'Moderate' : 'Low';
  }
  return alert.severity_tier || 'High';
}

export function normalizeAlert(a) {
  const rawHazard = String(a.hazard_type || 'HEATWAVE').toUpperCase();
  return {
    thread_id: a.thread_id,
    status: a.status || 'APPROVED',
    region: normalizeRegion(a.region),
    ward: a.ward || '',
    hazard_type: HAZARD_MAP[rawHazard] || rawHazard,
    severity_tier: normalizeSeverity(a),
    approved_at: a.approved_at || a.created_at || new Date().toISOString(),
    approved_by: a.approved_by || (a.status === 'AUTO_PUBLISHED' ? 'Routine Monitor' : 'Coordinator'),
    summary: {
      en: a.english_summary || a.summary || '',
      hi: a.hindi_summary || a.english_summary || '',
      mr: a.marathi_summary || a.hindi_summary || a.english_summary || '',
    },
    resident_steps: normalizeSteps(
      a.resident_steps,
      a.hindi_resident_steps,
      a.marathi_resident_steps
    ),
    commuter_steps: normalizeSteps(
      a.commuter_steps,
      a.hindi_commuter_steps,
      a.marathi_commuter_steps
    ),
  };
}

/** GET /api/alerts/live -> { alerts, shelters, isDemo } */
export async function fetchLiveAlerts() {
  if (!isNetworkAvailable()) {
    throw new Error('OFFLINE_MODE');
  }
  if (FORCE_MOCK) {
    return { alerts: MOCK_ALERTS.map(normalizeAlert), shelters: MOCK_SHELTERS, isDemo: true };
  }
  const res = await fetchWithTimeout(`${API_BASE}/api/alerts/live`);
  if (!res.ok) throw new Error(`alerts/live ${res.status}`);
  const data = await res.json();
  const alerts = Array.isArray(data) ? data : data.alerts || [];
  const shelters = Array.isArray(data) ? null : data.shelters || null;
  return {
    alerts: alerts
      .filter((a) => !a.status || a.status === 'APPROVED' || a.status === 'AUTO_PUBLISHED')
      .map(normalizeAlert),
    shelters: shelters ?? MOCK_SHELTERS,
    isDemo: false,
  };
}

export function getMockData() {
  return { alerts: MOCK_ALERTS.map(normalizeAlert), shelters: MOCK_SHELTERS, isDemo: true };
}

/** POST /api/citizen/report — maps Citizen PWA payload to strict `backend.schemas.CitizenReport`. */
export async function postCitizenReport(report) {
  if (!isNetworkAvailable()) {
    throw new Error('OFFLINE_MODE');
  }
  if (FORCE_MOCK) {
    await new Promise((r) => setTimeout(r, 300));
    return { ok: true, mock: true };
  }

  const rawType = String(report.type || report.report_type || 'SOS').toUpperCase();
  const mappedType = REPORT_TYPE_MAP[rawType] || 'SOS';
  const noteParts = [
    rawType !== mappedType ? `[${rawType}]` : '',
    report.note || '',
    report.lat != null && report.lng != null ? `GPS: ${report.lat}, ${report.lng}` : '',
  ].filter(Boolean);

  const payload = {
    id: String(report.client_id || report.id || `rep-${Date.now()}`),
    ward: String(report.ward || 'Delhi NCR').trim() || 'Delhi NCR',
    report_type: mappedType,
    note: noteParts.join(' ').slice(0, 2000),
    created_offline: Boolean(report.created_offline ?? !isNetworkAvailable()),
    timestamp: report.created_at || report.timestamp || new Date().toISOString(),
  };

  const res = await fetchWithTimeout(`${API_BASE}/api/citizen/report`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`citizen/report ${res.status}`);
  return res.json().catch(() => ({ ok: true }));
}
