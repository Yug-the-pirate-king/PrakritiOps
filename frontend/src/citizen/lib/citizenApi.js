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

const DAILY_FALLBACKS = {
  MUMBAI: {
    region: 'mumbai',
    ward: 'Mumbai - Dadar / Colaba',
    hazard_type: 'HEAT',
    risk_score: 41,
    temp_c: 31.8,
    humidity_pct: 74,
    aqi: 114,
    pm2_5: 41,
    soil_moisture: 0.33,
    resident_tip_en: 'Coastal humidity is 74% (feels warmer) — drink ORS/water every hour and keep rooms ventilated.',
    resident_tip_hi: 'मुंबई में नमी 74% है — हर घंटे पानी/ओआरएस पिएँ और घर में हवा आने दें।',
    resident_tip_mr: 'मुंबईत आर्द्रता ७४% आहे — दर तासाला पाणी/ओआरएस प्या आणि घरात खेळती हवा ठेवा.',
    commuter_tip_en: 'Carry water on local trains & BEST buses; check high-tide timings before coastal walks.',
    commuter_tip_hi: 'लोकल ट्रेन व बस में पानी साथ रखें; तटीय सड़कों पर हाई टाइड का समय देखें।',
    commuter_tip_mr: 'लोकल ट्रेन व बेस्ट प्रवासात पाणी सोबत ठेवा; किनारी भागात भरतीची वेळ तपासा.',
    source: 'cached_baseline',
  },
  DELHI: {
    region: 'delhi',
    ward: 'Delhi NCR - Anand Vihar / Central',
    hazard_type: 'AIR_QUALITY',
    risk_score: 44,
    temp_c: 33.5,
    humidity_pct: 38,
    aqi: 242,
    pm2_5: 112,
    soil_moisture: 0.2,
    resident_tip_en: 'PM2.5 is elevated (112 ug/m3) — keep windows shut during morning rush and drink water regularly.',
    resident_tip_hi: 'हवा में PM2.5 अधिक है (112) — सुबह खिड़कियाँ बंद रखें और नियमित पानी पिएँ।',
    resident_tip_mr: 'हवेत PM2.5 जास्त आहे (112) — सकाळच्या वेळेत खिडक्या बंद ठेवा आणि भरपूर पाणी प्या.',
    commuter_tip_en: 'Wear a well-fitting N95 mask for your 9 AM commute and prefer Metro over open two-wheelers.',
    commuter_tip_hi: 'सुबह 9 बजे की यात्रा में N95 मास्क पहनें और दोपहिया के बजाय मेट्रो चुनें।',
    commuter_tip_mr: 'सकाळी ९ च्या प्रवासात N95 मास्क वापरा आणि दुचाकीऐवजी मेट्रो निवडा.',
    source: 'cached_baseline',
  },
  MAHARASHTRA: {
    region: 'north_maharashtra',
    ward: 'North Maharashtra - Jalgaon / Nashik',
    hazard_type: 'DROUGHT',
    risk_score: 38,
    temp_c: 36.0,
    humidity_pct: 32,
    aqi: 92,
    pm2_5: 32,
    soil_moisture: 0.14,
    resident_tip_en: 'Soil moisture is low (0.14) — store morning supply in covered containers and avoid water waste.',
    resident_tip_hi: 'मिट्टी में नमी कम है (0.14) — सुबह का पानी ढककर रखें और पानी की बर्बादी रोकें।',
    resident_tip_mr: 'मातीतील ओलावा कमी आहे (0.14) — सकाळचे पाणी झाकलेल्या भांड्यात साठवा.',
    commuter_tip_en: 'Carry 1L drinking water and schedule outdoor farm/highway travel before 11 AM or after 4 PM.',
    commuter_tip_hi: '1 लीटर पानी साथ रखें और खेत या हाईवे यात्रा सुबह 11 से पहले या शाम 4 के बाद करें।',
    commuter_tip_mr: 'सोबत १ लिटर पाणी ठेवा आणि दुपारी ११ ते ४ दरम्यान प्रवास टाळा.',
    source: 'cached_baseline',
  },
};

export function getDailyFallback(regionKey) {
  return DAILY_FALLBACKS[regionKey] || DAILY_FALLBACKS.MUMBAI;
}

export async function fetchDailyStatus(regionKey, refresh = false) {
  if (!isNetworkAvailable() || FORCE_MOCK) {
    throw new Error('OFFLINE_MODE');
  }
  const apiRegion =
    regionKey === 'MAHARASHTRA'
      ? 'north_maharashtra'
      : regionKey === 'DELHI'
      ? 'delhi'
      : 'mumbai';
  const res = await fetchWithTimeout(
    `${API_BASE}/api/daily-status?region=${encodeURIComponent(apiRegion)}&refresh=${refresh ? 'true' : 'false'}`,
    {},
    refresh ? 18000 : 5000,
  );
  if (!res.ok) throw new Error(`daily-status ${res.status}`);
  return res.json();
}

export async function fetchNearbyHelp(regionKey, coords, radiusM = 3000, ward = null) {
  if (!isNetworkAvailable()) throw new Error('OFFLINE_MODE');
  const hasCoords =
    coords &&
    Number.isFinite(coords.lat) &&
    Number.isFinite(coords.lng);
  if (!hasCoords && !ward) {
    throw new Error('LOCATION_REQUIRED');
  }
  const upper = String(regionKey || 'MUMBAI').toUpperCase();
  const region =
    upper === 'MAHARASHTRA' || upper === 'NORTH_MAHARASHTRA'
      ? 'north_maharashtra'
      : upper === 'DELHI'
      ? 'delhi'
      : 'mumbai';
  const params = new URLSearchParams({ region, radius_m: String(radiusM) });
  if (hasCoords) {
    params.set('lat', String(coords.lat));
    params.set('lng', String(coords.lng));
  }
  if (ward) params.set('ward', ward);
  const response = await fetchWithTimeout(
    `${API_BASE}/api/citizen/nearby-help?${params.toString()}`,
    {},
    3500,
  );
  if (!response.ok) throw new Error(`nearby-help ${response.status}`);
  const data = await response.json();
  return Array.isArray(data) ? data : data.requests || [];
}

export async function respondToNearbyHelp(requestId, responderId) {
  if (!isNetworkAvailable()) throw new Error('OFFLINE_MODE');
  const response = await fetchWithTimeout(
    `${API_BASE}/api/citizen/nearby-help/${encodeURIComponent(requestId)}/respond`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ responder_id: responderId }),
    },
    3500,
  );
  if (!response.ok) throw new Error(`nearby-help response ${response.status}`);
  return response.json();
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
  const shareWithNearby =
    Boolean(report.share_with_nearby) && mappedType === 'SOS';
  const hasLocation =
    report.lat != null &&
    report.lng != null &&
    Number.isFinite(Number(report.lat)) &&
    Number.isFinite(Number(report.lng));
  const noteParts = [
    rawType !== mappedType ? `[${rawType}]` : '',
    report.note || '',
  ].filter(Boolean);

  const upperRegion = String(report.region || 'MUMBAI').toUpperCase();
  const region = upperRegion === 'MAHARASHTRA' || upperRegion === 'NORTH_MAHARASHTRA'
    ? 'north_maharashtra'
    : upperRegion === 'DELHI'
    ? 'delhi'
    : 'mumbai';
  const payload = {
    id: String(report.client_id || report.id || `rep-${Date.now()}`),
    ward: String(report.ward || 'Mumbai').trim() || 'Mumbai',
    report_type: mappedType,
    region,
    lat: shareWithNearby && hasLocation ? Number(report.lat) : null,
    lng: shareWithNearby && hasLocation ? Number(report.lng) : null,
    note: noteParts.join(' ').slice(0, 2000),
    created_offline: Boolean(report.created_offline ?? !isNetworkAvailable()),
    share_with_nearby: shareWithNearby,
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
