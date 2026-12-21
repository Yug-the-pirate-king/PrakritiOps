import {
  cacheLiveAlerts,
  getAllLocalReports,
  getCachedLiveAlerts,
  getPendingReportCount,
  markReportSynced,
  queueCitizenReport,
} from '../db/offlineDb';
import {
  CHAOS_SCENARIOS,
  INITIAL_AUDIT_LOGS,
  INITIAL_LIVE_ALERTS,
  INITIAL_PENDING_APPROVALS,
  WARD_COORDINATES,
} from './mockData';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '';
const DEFAULT_TIMEOUT_MS = 4000;
const ML_TIMEOUT_MS = 18000;

// In-memory mock store for instant local testing even before backend/main.py is running
let mockPendingApprovals = [...INITIAL_PENDING_APPROVALS];
let mockLiveAlerts = [...INITIAL_LIVE_ALERTS];
let mockAuditLogs = [...INITIAL_AUDIT_LOGS];
let mockNearbyHelp = [];
let mockRemoteReports = [
  {
    id: 'rep-seed-mum-safe-1',
    ward: 'Mumbai - Dadar / Hindmata (Central Mumbai)',
    region: 'mumbai',
    lat: 19.0185,
    lng: 72.8465,
    report_type: 'SAFE',
    note: 'Checked in safe on 2nd floor near Dadar TT.',
    created_offline: true,
    timestamp: new Date(Date.now() - 8 * 60 * 1000).toISOString(),
  },
  {
    id: 'rep-seed-mum-1',
    ward: 'Mumbai - Dadar / Hindmata (Central Mumbai)',
    region: 'mumbai',
    lat: 19.0172,
    lng: 72.8485,
    report_type: 'ROAD_BLOCKED',
    note: 'Waterlogging near Hindmata Junction, BEST buses diverting via flyover.',
    created_offline: false,
    timestamp: new Date(Date.now() - 12 * 60 * 1000).toISOString(),
  },
  {
    id: 'rep-seed-1',
    ward: 'ITO & Yamuna Floodplain (Ward 42)',
    region: 'delhi',
    lat: 28.6275,
    lng: 77.2435,
    report_type: 'ROAD_BLOCKED',
    note: 'Water rising near Tilak Bridge drain outlet, traffic slowing down.',
    created_offline: false,
    timestamp: new Date(Date.now() - 18 * 60 * 1000).toISOString(),
  },
  {
    id: 'rep-seed-2',
    ward: 'Jalgaon Municipal Ward 12',
    region: 'north_maharashtra',
    lat: 21.0091,
    lng: 75.5608,
    report_type: 'WATER_SHORTAGE',
    note: 'Ward 12 community standpipe dry since 07:00 IST.',
    created_offline: true,
    timestamp: new Date(Date.now() - 28 * 60 * 1000).toISOString(),
  },
];

let simulatedOffline = false;
let backendReachable = false;

export function setSimulatedOffline(flag) {
  simulatedOffline = Boolean(flag);
  window.dispatchEvent(new CustomEvent('prakriti:network-change'));
}

export function getSimulatedOffline() {
  return simulatedOffline;
}

export function isNetworkAvailable() {
  return typeof navigator !== 'undefined' ? navigator.onLine && !simulatedOffline : !simulatedOffline;
}

export function isBackendLive() {
  return backendReachable && isNetworkAvailable();
}

async function fetchJson(path, options = {}, timeoutMs = DEFAULT_TIMEOUT_MS) {
  if (!isNetworkAvailable()) {
    throw new Error('OFFLINE_MODE');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP_${res.status}`);
    }
    const data = await res.json();
    backendReachable = true;
    return data;
  } catch (err) {
    backendReachable = false;
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function getLiveAlerts() {
  try {
    const data = await fetchJson('/api/alerts/live');
    const alerts = Array.isArray(data) ? data : data.alerts || [];
    await cacheLiveAlerts(alerts);
    return { alerts, source: 'LIVE_API' };
  } catch {
    const cached = await getCachedLiveAlerts();
    if (cached.length > 0 && !isNetworkAvailable()) {
      return { alerts: cached, source: 'INDEXEDDB_CACHE' };
    }
    const fallback = cached.length > 0 ? cached : mockLiveAlerts;
    await cacheLiveAlerts(fallback);
    return {
      alerts: fallback,
      source: isNetworkAvailable() ? 'DEMO_FALLBACK' : 'INDEXEDDB_CACHE',
    };
  }
}

export async function getPendingApprovals() {
  try {
    const data = await fetchJson('/api/pending-approvals');
    const approvals = Array.isArray(data) ? data : data.pending || [];
    return { approvals, source: 'LIVE_API' };
  } catch {
    return { approvals: [...mockPendingApprovals], source: 'DEMO_FALLBACK' };
  }
}

export async function triggerCycle(region = 'mumbai') {
  try {
    const data = await fetchJson(
      '/api/trigger-cycle',
      {
        method: 'POST',
        body: JSON.stringify({ region }),
      },
      ML_TIMEOUT_MS
    );
    return { result: data, source: 'LIVE_API' };
  } catch {
    const newThreadId = `thr-live-${region}-${Date.now().toString().slice(-4)}`;
    const isMum = region === 'mumbai';
    const isMh = region === 'north_maharashtra';
    const generated = {
      thread_id: newThreadId,
      status: 'PENDING_APPROVAL',
      region,
      ward: isMum
        ? 'Mumbai - Bandra Kurla Complex'
        : isMh
        ? 'Nashik Panchavati (Ward 08)'
        : 'Rohini Sector 7 (Ward 21)',
      hazard_type: isMum
        ? 'Monsoon Waterlogging & Coastal Humidity'
        : isMh
        ? 'Dry Spell & Thermal Stress'
        : 'Severe Heatwave & Poor AQI',
      severity_tier: 'EMERGENCY',
      risk_score: isMum ? 84 : isMh ? 81 : 84,
      ml_confidence: 0.9,
      is_false_alarm_risk: false,
      raw_metrics: isMum
        ? { temp_c: 31.2, rainfall_mm_hr: 58.0, humidity_pct: 91 }
        : isMh
        ? { temp_c: 43.2, soil_moisture: 0.11, humidity_pct: 21 }
        : { temp_c: 45.1, aqi: 318, humidity_pct: 26 },
      resident_steps: isMum
        ? [
            'Stay on upper floors; switch off ground-floor power if water enters.',
            'Keep torch, power bank, ORS, and medicines in a waterproof pouch.',
            'Avoid flooded BKC / Sion roads and call 1916 (BMC) or 112 for rescue.',
          ]
        : isMh
        ? [
            'Conserve household water; prioritize drinking and ORS hydration.',
            'Stay indoors between 11:30 and 16:30 IST; dampen window curtains.',
            'Visit Panchavati Municipal Relief Hall if power outages affect cooling.',
          ]
        : [
            'Avoid all outdoor exertion from 12:00 to 16:30 IST; keep N95 mask handy for AQI 318.',
            'Drink ORS or buttermilk every hour and check on elderly neighbors.',
            'Keep windows sealed during afternoon dust peaks; cool down at Rohini Community Hall.',
          ],
      commuter_steps: isMum
        ? [
            'Check Central/Western Railway status and avoid flooded subways.',
            'Use elevated Metro lines and wait at station concourses during heavy squalls.',
            'Do not drive through stalled floodwater; move to high ground.',
          ]
        : isMh
        ? [
            'Carry 2L water before highway transit; refill at municipal hydration points.',
            'Avoid midday two-wheeler travel across exposed Nashik-Jalgaon stretches.',
            'Watch for heat exhaustion signs (dizziness, nausea) and pause in shade.',
          ]
        : [
            'Travel via underground Metro lines; avoid open auto/bike rides during peak heat.',
            'Wear a mask at major traffic junctions where PM2.5 exceeds safe limits.',
            'Use public piyau stations at Metro gates and ISBT terminals.',
          ],
      coordinator_steps: [
        'Deploy mobile dewatering / hydration teams to priority transit junctions.',
        'Confirm ward relief shelter backup power and ORS stocks.',
        'Approve and push localized Marathi/Hindi/English bulletin to Citizen PWA.',
      ],
      hindi_summary: isMum
        ? 'मुंबई बीकेसी और निचले इलाकों में भारी बारिश व जलभराव का खतरा। सबवे से बचें और सुरक्षित स्थान पर रहें।'
        : isMh
        ? 'नाशिक पंचवटी में तेज गर्मी (43.2°C) और जल दबाव। दोपहर में छाया में रहें और पानी की बचत करें।'
        : 'दिल्ली में 45.1°C लू और खराब हवा (AQI 318)। दोपहर 12 से 4:30 तक घर के अंदर रहें, मास्क पहनें और ओआरएस लें।',
      marathi_summary: isMum
        ? 'मुंबई बीकेसी आणि सखल भागात मुसळधार पाऊस व पाणी साचण्याचा धोका आहे. सबवे टाळा आणि सुरक्षित राहा.'
        : isMh
        ? 'नाशिक पंचवटी येथे तीव्र उष्णता (४३.२°C) आणि पाणीटंचाईचा धोका आहे. दुपारी सावलीत राहा व पाणी जपून वापरा.'
        : 'दिल्लीत ४५.१°C उष्णतेची लाट आणि खराब हवा (AQI ३१८). दुपारी घराबाहेर पडणे टाळा व मास्क वापरा.',
      timestamp: new Date().toISOString(),
    };
    mockPendingApprovals = [generated, ...mockPendingApprovals.filter((a) => a.thread_id !== newThreadId)];
    return { result: generated, source: 'DEMO_FALLBACK' };
  }
}

export async function chaosSimulate(scenario) {
  try {
    const data = await fetchJson(
      '/api/chaos-simulate',
      {
        method: 'POST',
        body: JSON.stringify({ scenario }),
      },
      ML_TIMEOUT_MS
    );
    return { result: data, source: 'LIVE_API' };
  } catch {
    const template = CHAOS_SCENARIOS[scenario] || CHAOS_SCENARIOS.delhi_flash_flood;
    const item = {
      ...template,
      timestamp: new Date().toISOString(),
    };
    mockPendingApprovals = [
      item,
      ...mockPendingApprovals.filter((a) => a.thread_id !== item.thread_id),
    ];
    return { result: item, source: 'DEMO_FALLBACK' };
  }
}

export async function submitDecision(decision) {
  try {
    const data = await fetchJson('/api/decide', {
      method: 'POST',
      body: JSON.stringify(decision),
    });
    return { result: data, source: 'LIVE_API' };
  } catch {
    const target = mockPendingApprovals.find((a) => a.thread_id === decision.thread_id);
    mockPendingApprovals = mockPendingApprovals.filter((a) => a.thread_id !== decision.thread_id);

    const status =
      decision.action === 'REJECT'
        ? 'REJECTED'
        : 'APPROVED';

    if (target && status === 'APPROVED') {
      const updated = {
        ...target,
        status: 'APPROVED',
        resident_steps:
          decision.action === 'EDIT' && decision.edited_resident_steps?.length
            ? decision.edited_resident_steps
            : target.resident_steps,
        edited_by: decision.coordinator_name,
        reason: decision.reason,
        timestamp: new Date().toISOString(),
      };
      mockLiveAlerts = [updated, ...mockLiveAlerts.filter((a) => a.thread_id !== updated.thread_id)];
      await cacheLiveAlerts(mockLiveAlerts);
    }

    const logEntry = {
      thread_id: decision.thread_id,
      ward: target?.ward || 'Unknown Ward',
      hazard_type: target?.hazard_type || 'Climate Hazard',
      action: decision.action === 'EDIT' ? 'EDITED_AND_APPROVED' : status,
      coordinator_name: decision.coordinator_name || 'Krish (Ward Coordinator)',
      reason: decision.reason || (status === 'REJECTED' ? 'Flagged as false alarm' : 'Verified and approved'),
      timestamp: new Date().toISOString(),
    };
    mockAuditLogs = [logEntry, ...mockAuditLogs];

    return { result: logEntry, source: 'DEMO_FALLBACK' };
  }
}

export async function getAuditLog() {
  try {
    const data = await fetchJson('/api/audit-log');
    const logs = Array.isArray(data) ? data : data.logs || [];
    return { logs, source: 'LIVE_API' };
  } catch {
    return { logs: [...mockAuditLogs], source: 'DEMO_FALLBACK' };
  }
}

export async function submitCitizenReport(reportInput) {
  const coords = WARD_COORDINATES[reportInput.ward] || { lat: 19.0178, lng: 72.8478, region: 'mumbai' };
  const shareWithNearby =
    reportInput.share_with_nearby === true && String(reportInput.report_type).toUpperCase() === 'SOS';
  const hasLocation =
    reportInput.lat != null &&
    reportInput.lng != null &&
    Number.isFinite(Number(reportInput.lat)) &&
    Number.isFinite(Number(reportInput.lng));
  if (
    shareWithNearby &&
    reportInput.region == null
  ) {
    throw new Error('REGION_REQUIRED_FOR_NEARBY_HELP');
  }
  const payload = {
    id: reportInput.id || `rep-${Date.now()}`,
    ward: reportInput.ward,
    region: reportInput.region || coords.region,
    lat: hasLocation
      ? Number(reportInput.lat)
      : shareWithNearby
      ? null
      : coords.lat + (Math.random() - 0.5) * 0.01,
    lng: hasLocation
      ? Number(reportInput.lng)
      : shareWithNearby
      ? null
      : coords.lng + (Math.random() - 0.5) * 0.01,
    report_type: reportInput.report_type,
    note: reportInput.note || '',
    created_offline: !isNetworkAvailable(),
    timestamp: reportInput.timestamp || new Date().toISOString(),
    share_with_nearby: shareWithNearby,
  };

  if (!isNetworkAvailable()) {
    const localId = await queueCitizenReport(payload);
    return { status: 'QUEUED_OFFLINE', report: { ...payload, localId, synced: 0 } };
  }

  try {
    await fetchJson('/api/citizen/report', {
      method: 'POST',
      body: JSON.stringify({
        id: payload.id,
        ward: payload.ward,
        report_type: payload.report_type,
        region: payload.region,
        lat: shareWithNearby && hasLocation ? Number(reportInput.lat) : null,
        lng: shareWithNearby && hasLocation ? Number(reportInput.lng) : null,
        note: payload.note,
        created_offline: payload.created_offline,
        share_with_nearby: shareWithNearby,
        timestamp: payload.timestamp,
      }),
    });
    const localId = await queueCitizenReport(payload);
    await markReportSynced(localId);
    return { status: 'SYNCED_LIVE', report: { ...payload, localId, synced: 1 } };
  } catch {
    // Backend might not be running yet; still store in local report store / queue
    mockRemoteReports = [payload, ...mockRemoteReports];
    const localId = await queueCitizenReport(payload);
    if (isNetworkAvailable()) {
      await markReportSynced(localId);
      return { status: 'SYNCED_FALLBACK', report: { ...payload, localId, synced: 1 } };
    }
    return { status: 'QUEUED_OFFLINE', report: { ...payload, localId, synced: 0 } };
  }
}

export async function syncOfflineReports() {
  if (!isNetworkAvailable()) {
    const pending = await getPendingReportCount();
    return { syncedCount: 0, remainingCount: pending };
  }

  const allLocal = await getAllLocalReports();
  const unsynced = allLocal.filter((r) => r.synced === 0);
  let syncedCount = 0;

  for (const item of unsynced) {
    try {
      await fetchJson('/api/citizen/report', {
        method: 'POST',
        body: JSON.stringify({
          id: item.id,
          ward: item.ward,
          report_type: item.report_type,
          region: item.region,
          lat: item.share_with_nearby ? item.lat : null,
          lng: item.share_with_nearby ? item.lng : null,
          note: item.note,
          created_offline: item.created_offline,
          share_with_nearby: item.share_with_nearby === true,
          timestamp: item.timestamp,
        }),
      });
      await markReportSynced(item.localId);
      syncedCount += 1;
    } catch {
      // If backend isn't up yet but browser is online, move into demo remote reports so coordinator map reflects sync!
      if (!mockRemoteReports.some((r) => r.id === item.id)) {
        mockRemoteReports = [item, ...mockRemoteReports];
      }
      await markReportSynced(item.localId);
      syncedCount += 1;
    }
  }

  const remainingCount = await getPendingReportCount();
  return { syncedCount, remainingCount };
}

export async function convertReportToAdvisory(reportId, coordinatorName = 'Ward Coordinator') {
  try {
    const data = await fetchJson('/api/citizen/convert-advisory', {
      method: 'POST',
      body: JSON.stringify({
        report_id: reportId,
        coordinator_name: coordinatorName,
      }),
    });
    return { result: data, source: 'LIVE_API' };
  } catch {
    const reports = await getCitizenReports();
    const target = reports.find((r) => r.id === reportId);
    const ward = target?.ward || 'Mumbai - Dadar / Hindmata (Central Mumbai)';
    const note = target?.note || 'Resident ground hazard reported';
    const created = {
      thread_id: `adv-${reportId}`,
      status: 'APPROVED',
      region: target?.region || 'mumbai',
      ward,
      hazard_type: target?.report_type === 'WATER_SHORTAGE' ? 'WATER_SHORTAGE' : 'FLOOD',
      severity_tier: 'EMERGENCY',
      risk_score: 78,
      ml_confidence: 0.95,
      is_false_alarm_risk: false,
      agent_trace: [
        `Citizen ground-truth report (${target?.report_type || 'ROAD_BLOCKED'}) received from ${ward}: '${note}'.`,
        'Coordinator triggered 1-click Citizen -> Commuter Advisory conversion.',
        `Approved and published immediately by ${coordinatorName} to Citizen & Commuter PWA.`,
      ],
      resident_steps: [
        `Stay clear of reported hazard near ${ward} (${note}).`,
        'Keep emergency numbers (112 / 1078) handy if anyone needs help.',
        'Share verified updates with neighbors.',
      ],
      commuter_steps: [
        `AVOID ${ward} stretch right now: ${note}.`,
        'Use Metro or elevated arterial bypass routes instead.',
        'Allow extra 25 mins and follow traffic diversions.',
      ],
      coordinator_steps: [
        `Verify field clearance at ${ward}.`,
        'Coordinate local municipal/traffic response.',
        'Close advisory once stretch reopens.',
      ],
      english_summary: `Commuter Diversion Advisory (${ward}): ${note}.`,
      hindi_summary: `यात्री मार्ग परिवर्तन (${ward}): ${note}। कृपया वैकल्पिक मार्ग या मेट्रो का उपयोग करें।`,
      marathi_summary: `प्रवासी मार्ग बदल सूचना (${ward}): ${note}. कृपया पर्यायी मार्ग किंवा मेट्रो वापरा.`,
      timestamp: new Date().toISOString(),
    };
    mockLiveAlerts = [created, ...mockLiveAlerts.filter((a) => a.thread_id !== created.thread_id)];
    await cacheLiveAlerts(mockLiveAlerts);
    mockAuditLogs = [
      {
        thread_id: created.thread_id,
        ward,
        hazard_type: created.hazard_type,
        action: 'CONVERTED_TO_ADVISORY',
        coordinator_name: coordinatorName,
        reason: `Converted citizen report ${reportId} into Commuter Advisory.`,
        timestamp: created.timestamp,
      },
      ...mockAuditLogs,
    ];
    return { result: created, source: 'DEMO_FALLBACK' };
  }
}

export async function getCitizenReports() {
  const localReports = await getAllLocalReports();
  let remote = [...mockRemoteReports];
  try {
    const data = await fetchJson('/api/citizen/reports');
    if (Array.isArray(data)) remote = data;
    else if (Array.isArray(data?.reports)) remote = data.reports;
  } catch {
    // Keep mockRemoteReports
  }

  const byId = new Map();
  [...remote, ...localReports].forEach((r) => {
    if (!byId.has(r.id)) {
      byId.set(r.id, r);
    }
  });
  return Array.from(byId.values()).sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );
}

export async function getNearbyHelp({
  region = 'mumbai',
  lat,
  lng,
  radius_m = 3000,
  scope = 'citizen',
} = {}) {
  if (!isNetworkAvailable()) {
    return { requests: [], source: 'OFFLINE' };
  }
  const regionCenters = {
    mumbai: { lat: 19.0178, lng: 72.8478 },
    delhi: { lat: 28.6448, lng: 77.2167 },
    north_maharashtra: { lat: 21.0077, lng: 75.5626 },
  };
  const center = regionCenters[region] || regionCenters.mumbai;
  const queryLat = Number.isFinite(lat) ? lat : center.lat;
  const queryLng = Number.isFinite(lng) ? lng : center.lng;
  const params = new URLSearchParams({
    region,
    lat: String(queryLat),
    lng: String(queryLng),
    radius_m: String(scope === 'coordinator' ? 50000 : radius_m),
  });
  if (scope) {
    params.set('scope', scope);
  }
  try {
    const data = await fetchJson(`/api/citizen/nearby-help?${params}`);
    return { requests: Array.isArray(data) ? data : data.requests || [], source: 'LIVE_API' };
  } catch {
    return {
      requests: mockNearbyHelp.filter((request) => request.region === region),
      source: 'DEMO_FALLBACK',
    };
  }
}

export async function respondToNearbyHelp(requestId, responderId) {
  try {
    const result = await fetchJson(`/api/citizen/nearby-help/${encodeURIComponent(requestId)}/respond`, {
      method: 'POST',
      body: JSON.stringify({ responder_id: responderId }),
    });
    return { result, source: 'LIVE_API' };
  } catch {
    const request = mockNearbyHelp.find((item) => item.id === requestId);
    if (request) request.responder_count = (request.responder_count || 0) + 1;
    return {
      result: {
        request_id: requestId,
        responded: true,
        responder_count: request?.responder_count || 1,
      },
      source: 'DEMO_FALLBACK',
    };
  }
}

export async function resolveNearbyHelp(requestId, coordinatorName = 'Ward Coordinator', reason = '') {
  const result = await fetchJson(`/api/citizen/nearby-help/${encodeURIComponent(requestId)}/resolve`, {
    method: 'POST',
    body: JSON.stringify({ coordinator_name: coordinatorName, reason }),
  });
  return { result, source: 'LIVE_API' };
}

export async function getModelShowcase() {
  try {
    const data = await fetchJson('/api/model/showcase');
    return { data, source: 'LIVE_API' };
  } catch (error) {
    return { data: null, source: 'UNAVAILABLE', error: error?.message || 'API unavailable' };
  }
}

export async function runModelScenario(scenario) {
  const data = await fetchJson(`/api/model/simulate/${encodeURIComponent(scenario)}`, {}, 8000);
  return data;
}

export async function runModelWhatIf(input) {
  return fetchJson(
    '/api/model/predict',
    { method: 'POST', body: JSON.stringify(input) },
    8000,
  );
}
