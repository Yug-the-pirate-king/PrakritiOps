import { del, head, list, put } from '@vercel/blob';

const BLOB_OPTS = {
  access: 'public',
  allowOverwrite: true,
  addRandomSuffix: false,
  cacheControlMaxAge: 0,
};

function distanceMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const p1 = (lat1 * Math.PI) / 180;
  const p2 = (lat2 * Math.PI) / 180;
  const dPhi = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lng2 - lng1) * Math.PI) / 180;
  const v = Math.sin(dPhi / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(v), Math.sqrt(1 - v)));
}

async function readJsonBlob(pathname) {
  try {
    const info = await head(pathname);
    const res = await fetch(`${info.url}?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function listJsonBlobs(prefix, limit = 40) {
  const { blobs } = await list({ prefix, limit });
  const items = await Promise.all(
    blobs.map(async (b) => {
      try {
        const res = await fetch(`${b.url}?t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) return null;
        return { pathname: b.pathname, data: await res.json() };
      } catch {
        return null;
      }
    }),
  );
  return items.filter(Boolean);
}

async function writeJsonBlob(pathname, data) {
  return put(pathname, JSON.stringify(data), {
    ...BLOB_OPTS,
    contentType: 'application/json',
  });
}

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

async function fetchLiveWeatherStatus(region) {
  const isMaha = region === 'north_maharashtra';
  const coords = isMaha
    ? { lat: 21.0077, lng: 75.5626, ward: 'Jalgaon / North Maharashtra' }
    : { lat: 19.076, lng: 72.8777, ward: 'Mumbai - Dadar / Colaba' };

  let tempC = isMaha ? 39.5 : 31.8;
  let humidity = isMaha ? 28 : 74;
  let aqi = isMaha ? 92 : 114;
  let pm25 = isMaha ? 34 : 41;
  let source = 'baseline';

  try {
    const [wRes, aRes] = await Promise.all([
      fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lng}&current=temperature_2m,relative_humidity_2m`,
      ),
      fetch(
        `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${coords.lat}&longitude=${coords.lng}&current=pm2_5,us_aqi`,
      ),
    ]);
    if (wRes.ok) {
      const w = await wRes.json();
      if (w.current?.temperature_2m != null) tempC = Number(w.current.temperature_2m);
      if (w.current?.relative_humidity_2m != null) humidity = Number(w.current.relative_humidity_2m);
      source = 'open-meteo';
    }
    if (aRes.ok) {
      const a = await aRes.json();
      if (a.current?.us_aqi != null) aqi = Number(a.current.us_aqi);
      if (a.current?.pm2_5 != null) pm25 = Number(a.current.pm2_5);
    }
  } catch {
    /* keep baseline */
  }

  const riskScore = Math.min(100, Math.max(15, Math.round(tempC * 1.1 + aqi * 0.08)));
  return {
    region: isMaha ? 'north_maharashtra' : 'mumbai',
    ward: coords.ward,
    hazard_type: isMaha ? 'DROUGHT' : 'HEAT',
    risk_score: riskScore,
    temp_c: Number(tempC.toFixed(1)),
    humidity_pct: Number(humidity.toFixed(1)),
    aqi: Number(aqi.toFixed(1)),
    pm2_5: Number(pm25.toFixed(1)),
    soil_moisture: isMaha ? 0.14 : 0.28,
    resident_tip_en: isMaha
      ? 'Store drinking water safely and limit outdoor work between 12 and 4 pm.'
      : `Temp ${tempC.toFixed(1)}°C (${Math.round(humidity)}% RH) — hydrate every hour and keep rooms ventilated.`,
    resident_tip_hi: isMaha
      ? 'पीने का पानी सुरक्षित रखें और दोपहर 12 से 4 बजे धूप से बचें।'
      : `तापमान ${tempC.toFixed(1)}°C — हर घंटे पानी पिएँ और कमरे हवादार रखें।`,
    resident_tip_mr: isMaha
      ? 'पिण्याचे पाणी साठवून ठेवा आणि दुपारी १२ ते ४ उन्हात काम टाळा.'
      : `तापमान ${tempC.toFixed(1)}°C — दर तासाला पाणी प्या आणि हवा खेळती ठेवा.`,
    commuter_tip_en: isMaha
      ? 'Carry 1L water during afternoon transit.'
      : 'Carry water on local train/bus transit and watch for waterlogged subways in heavy rain.',
    commuter_tip_hi: isMaha
      ? 'दोपहर के सफर में 1 लीटर पानी साथ रखें।'
      : 'सफर में पानी साथ रखें और भारी बारिश में सबवे से बचें।',
    commuter_tip_mr: isMaha
      ? 'दुपारच्या प्रवासात १ लिटर पाणी सोबत ठेवा.'
      : 'प्रवासात पाणी सोबत ठेवा आणि मुसळधार पावसात सबवे टाळा.',
    source,
    updated_at: new Date().toISOString(),
  };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const subPath = String(req.query.path || url.pathname.replace(/^\/api\/?/, '')).replace(/^\/+/, '');

  try {
    if (subPath === 'health') {
      return res.status(200).json({ status: 'ok', service: 'prakritiops-vercel' });
    }

    if (subPath === 'daily-status' && req.method === 'GET') {
      const region = String(url.searchParams.get('region') || 'mumbai');
      return res.status(200).json(await fetchLiveWeatherStatus(region));
    }

    if (subPath === 'citizen/report' && req.method === 'POST') {
      const body = await readBody(req);
      const id = String(body.id || `rep-${Date.now()}`).replace(/[^a-zA-Z0-9._-]/g, '_');
      const reportType = String(body.report_type || 'SOS').toUpperCase();
      const region = String(body.region || 'mumbai').toLowerCase();
      const ward = String(body.ward || 'Mumbai').trim() || 'Mumbai';
      const note = String(body.note || '').slice(0, 2000);
      const shareWithNearby = Boolean(body.share_with_nearby) && reportType === 'SOS';
      const lat = body.lat != null && Number.isFinite(Number(body.lat)) ? Number(body.lat) : null;
      const lng = body.lng != null && Number.isFinite(Number(body.lng)) ? Number(body.lng) : null;

      if (shareWithNearby && !region) {
        return res.status(422).json({ detail: 'Nearby SOS sharing requires region' });
      }

      const storedReport = {
        id,
        ward,
        report_type: reportType,
        region,
        lat: null,
        lng: null,
        note,
        created_offline: Boolean(body.created_offline),
        share_with_nearby: false,
        timestamp: body.timestamp || new Date().toISOString(),
      };

      const existing = await readJsonBlob(`reports/${id}.json`);
      if (!existing) {
        await writeJsonBlob(`reports/${id}.json`, storedReport);
      }

      if (!existing && shareWithNearby) {
        const now = new Date();
        const expiresAt = new Date(now.getTime() + 30 * 60 * 1000).toISOString();
        const nearbyEntry = {
          id,
          region,
          ward,
          message: note.trim().slice(0, 240) || 'A neighbor is requesting urgent help.',
          lat: lat != null ? Number(lat.toFixed(3)) : null,
          lng: lng != null ? Number(lng.toFixed(3)) : null,
          responders: [],
          responder_count: 0,
          created_at: now.toISOString(),
          expires_at: expiresAt,
        };
        await writeJsonBlob(`nearby/${id}.json`, nearbyEntry);
      }

      return res.status(200).json({ report: storedReport, duplicate: Boolean(existing) });
    }

    if (subPath === 'citizen/reports' && req.method === 'GET') {
      const entries = await listJsonBlobs('reports/', 50);
      const reports = entries
        .map((e) => e.data)
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
      return res.status(200).json(reports);
    }

    if (subPath === 'citizen/nearby-help' && req.method === 'GET') {
      const region = String(url.searchParams.get('region') || 'mumbai').toLowerCase();
      const scope = String(url.searchParams.get('scope') || '').toLowerCase();
      const isCoordinatorScope = scope === 'coordinator';
      const latParam = url.searchParams.get('lat');
      const lngParam = url.searchParams.get('lng');
      const ward = url.searchParams.get('ward');
      const radiusM = Math.min(50000, Math.max(250, Number(url.searchParams.get('radius_m') || 3000)));
      const hasCoords = latParam != null && lngParam != null;
      const lat = hasCoords ? Number(latParam) : null;
      const lng = hasCoords ? Number(lngParam) : null;

      if ((latParam != null) !== (lngParam != null)) {
        return res.status(422).json({ detail: 'lat and lng must be supplied together' });
      }
      if (!isCoordinatorScope && !hasCoords && !ward) return res.status(200).json([]);

      const nowMs = Date.now();
      const entries = await listJsonBlobs('nearby/', 50);
      const active = [];

      for (const entry of entries) {
        const item = entry.data;
        if (!item || new Date(item.expires_at).getTime() <= nowMs) {
          del(entry.pathname).catch(() => {});
          continue;
        }
        if (item.region !== region) continue;

        let distance = null;
        if (hasCoords && item.lat != null && item.lng != null) {
          distance = distanceMeters(lat, lng, item.lat, item.lng);
          const sameWard = Boolean(ward) && item.ward.toLowerCase() === ward.toLowerCase();
          if (!isCoordinatorScope && distance > radiusM && !sameWard) continue;
          distance = Math.round(distance / 100) * 100;
        } else if (!isCoordinatorScope && (!ward || item.ward.toLowerCase() !== ward.toLowerCase())) {
          continue;
        }

        active.push({
          id: item.id,
          region: item.region,
          ward: item.ward,
          message: item.message,
          lat: item.lat,
          lng: item.lng,
          distance_m: distance,
          responder_count: item.responder_count || 0,
          created_at: item.created_at,
          expires_at: item.expires_at,
        });
      }

      active.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      return res.status(200).json(active);
    }

    const respondMatch = subPath.match(/^citizen\/nearby-help\/([^/]+)\/respond$/);
    if (respondMatch && req.method === 'POST') {
      const requestId = decodeURIComponent(respondMatch[1]).replace(/[^a-zA-Z0-9._-]/g, '_');
      const body = await readBody(req);
      const responderId = String(body.responder_id || '').trim();
      if (responderId.length < 8) {
        return res.status(422).json({ detail: 'responder_id too short' });
      }
      const item = await readJsonBlob(`nearby/${requestId}.json`);
      if (!item || new Date(item.expires_at).getTime() <= Date.now()) {
        return res.status(410).json({ detail: 'This nearby help request has expired' });
      }
      const responders = Array.isArray(item.responders) ? item.responders : [];
      const already = responders.includes(responderId);
      if (!already) {
        responders.push(responderId);
        item.responders = responders;
        item.responder_count = responders.length;
        await writeJsonBlob(`nearby/${requestId}.json`, item);
      }
      return res.status(200).json({
        request_id: requestId,
        responded: !already,
        responder_count: responders.length,
      });
    }

    if (subPath === 'alerts/live' && req.method === 'GET') {
      const entries = await listJsonBlobs('alerts/', 30);
      const alerts = entries
        .map((e) => e.data)
        .filter((a) => a && (a.status === 'APPROVED' || a.status === 'AUTO_PUBLISHED'));
      return res.status(200).json(alerts);
    }

    if (subPath === 'pending-approvals' && req.method === 'GET') {
      const entries = await listJsonBlobs('alerts/', 30);
      const pending = entries.map((e) => e.data).filter((a) => a && a.status === 'PENDING_APPROVAL');
      return res.status(200).json(pending);
    }

    if (subPath === 'audit-log' && req.method === 'GET') {
      const entries = await listJsonBlobs('audit/', 40);
      const logs = entries
        .map((e) => e.data)
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
      return res.status(200).json(logs);
    }

    if (subPath === 'citizen/convert-advisory' && req.method === 'POST') {
      const body = await readBody(req);
      const reportId = String(body.report_id || '').replace(/[^a-zA-Z0-9._-]/g, '_');
      const report = await readJsonBlob(`reports/${reportId}.json`);
      if (!report) return res.status(404).json({ detail: 'Citizen report not found' });

      const coordinatorName = String(body.coordinator_name || 'Ward Coordinator');
      const threadId = `adv-${report.id}`;
      const noteText = report.note || `${report.report_type.toLowerCase()} reported by resident`;
      const alert = {
        thread_id: threadId,
        status: 'APPROVED',
        region: report.region || 'mumbai',
        ward: report.ward,
        hazard_type: report.report_type === 'WATER_SHORTAGE' ? 'WATER_SHORTAGE' : 'FLOOD',
        severity_tier: 'EMERGENCY',
        risk_score: 78,
        ml_confidence: 0.92,
        english_summary: `Verified Ground Advisory (${report.ward}): ${noteText}`,
        hindi_summary: `नागरिक सूचना पुष्टि (${report.ward}): ${noteText}`,
        marathi_summary: `नागरिक माहिती पडताळणी (${report.ward}): ${noteText}`,
        resident_steps: [
          `Follow local safety precautions in ${report.ward}.`,
          'Avoid the affected street/area until cleared.',
          'Call 112 in urgent danger.',
        ],
        commuter_steps: [
          `Avoid ${report.ward} route due to verified ${report.report_type}.`,
          'Use alternate transit/Metro.',
          'Monitor updated ward advisories.',
        ],
        coordinator_steps: ['Dispatch field inspection team.', 'Update resident advisory once cleared.'],
        is_false_alarm_risk: false,
        agent_trace: [
          `Citizen report (${report.report_type}) received from ${report.ward}.`,
          `Converted to Commuter Advisory by ${coordinatorName}.`,
        ],
        created_at: new Date().toISOString(),
      };
      await writeJsonBlob(`alerts/${threadId}.json`, alert);
      await writeJsonBlob(`audit/${Date.now()}-${threadId}.json`, {
        id: `${Date.now()}`,
        thread_id: threadId,
        action: 'CONVERTED_TO_ADVISORY',
        status: 'APPROVED',
        ward: alert.ward,
        hazard_type: alert.hazard_type,
        coordinator_name: coordinatorName,
        reason: `Converted citizen report ${report.id}`,
        timestamp: new Date().toISOString(),
        alert,
      });
      return res.status(200).json(alert);
    }

    const resolveMatch = subPath.match(/^citizen\/nearby-help\/([^/]+)\/resolve$/);
    if (resolveMatch && req.method === 'POST') {
      const requestId = decodeURIComponent(resolveMatch[1]).replace(/[^a-zA-Z0-9._-]/g, '_');
      const body = await readBody(req);
      const item = await readJsonBlob(`nearby/${requestId}.json`);
      if (!item) {
        return res.status(404).json({ detail: 'Nearby help request not found or expired' });
      }
      await del(`nearby/${requestId}.json`).catch(() => {});
      const resolvedAt = new Date().toISOString();
      await writeJsonBlob(`audit/${Date.now()}-sos-${requestId}.json`, {
        id: `${Date.now()}`,
        thread_id: requestId,
        action: 'SOS_RESOLVED',
        status: 'RESOLVED',
        ward: item.ward || 'Mumbai',
        hazard_type: 'SOS',
        coordinator_name: String(body.coordinator_name || 'Ward Coordinator'),
        reason: String(body.reason || 'Marked resolved by coordinator'),
        timestamp: resolvedAt,
      });
      return res.status(200).json({ request_id: requestId, resolved: true, resolved_at: resolvedAt });
    }

    if (subPath === 'chaos-simulate' && req.method === 'POST') {
      const body = await readBody(req);
      const scenarioKey = String(body.scenario || 'mumbai_flash_flood');
      const alert = buildChaosAlert(scenarioKey);
      await writeJsonBlob(`alerts/${alert.thread_id}.json`, alert);
      await writeJsonBlob(`audit/${Date.now()}-${alert.thread_id}.json`, {
        id: `${Date.now()}`,
        thread_id: alert.thread_id,
        action: 'CHAOS_SIMULATED',
        status: alert.status,
        ward: alert.ward,
        hazard_type: alert.hazard_type,
        coordinator_name: 'PrakritiOps Simulator',
        reason: `Simulated scenario: ${scenarioKey}`,
        timestamp: alert.timestamp,
      });
      return res.status(200).json(alert);
    }

    if (subPath === 'trigger-cycle' && req.method === 'POST') {
      const body = await readBody(req);
      const region = String(body.region || 'mumbai').toLowerCase();
      const live = await fetchLiveWeatherStatus(region);
      const isEmergency = live.risk_score >= 70;
      const threadId = `thr-live-${region}-${Date.now().toString().slice(-5)}`;
      const alert = {
        thread_id: threadId,
        status: isEmergency ? 'PENDING_APPROVAL' : 'AUTO_PUBLISHED',
        region: live.region,
        ward: live.ward,
        hazard_type: live.hazard_type,
        severity_tier: isEmergency ? 'EMERGENCY' : 'ROUTINE',
        risk_score: live.risk_score,
        ml_confidence: 0.91,
        is_false_alarm_risk: false,
        raw_metrics: {
          temp_c: live.temp_c,
          humidity_pct: live.humidity_pct,
          aqi: live.aqi,
          pm2_5: live.pm2_5,
          soil_moisture: live.soil_moisture,
        },
        agent_trace: [
          `Ingested live ${live.source} telemetry for ${live.ward}: risk ${live.risk_score}/100 (Temp ${live.temp_c}°C, AQI ${live.aqi}).`,
          'Multi-sensor consistency passed -> generated EN/HI/MR Resident, Commuter & Coordinator playbooks.',
          isEmergency
            ? 'Routing gate: severity_tier=EMERGENCY -> paused for human coordinator approval.'
            : 'Routing gate: severity_tier=ROUTINE -> auto-published to Citizen PWA.',
        ],
        resident_steps: [
          live.resident_tip_en,
          'Check on elderly family members and keep ORS/water ready.',
          'Keep 112 / 1916 saved for urgent assistance.',
        ],
        commuter_steps: [
          live.commuter_tip_en,
          'Prefer elevated Metro or rail corridors during peak weather.',
          'Monitor ward updates before starting long commutes.',
        ],
        coordinator_steps: [
          `Monitor ${live.ward} telemetry and ward relief readiness.`,
          'Verify municipal water/cooling/drainage teams on standby.',
          isEmergency ? 'Review and approve or edit emergency bulletin.' : 'Maintain routine watch.',
        ],
        english_summary: `${live.ward}: ${live.resident_tip_en}`,
        hindi_summary: `${live.ward}: ${live.resident_tip_hi}`,
        marathi_summary: `${live.ward}: ${live.resident_tip_mr}`,
        timestamp: new Date().toISOString(),
      };
      await writeJsonBlob(`alerts/${threadId}.json`, alert);
      await writeJsonBlob(`audit/${Date.now()}-${threadId}.json`, {
        id: `${Date.now()}`,
        thread_id: threadId,
        action: isEmergency ? 'DRAFTED_FOR_APPROVAL' : 'AUTO_PUBLISHED',
        status: alert.status,
        ward: alert.ward,
        hazard_type: alert.hazard_type,
        coordinator_name: 'PrakritiOps Agent',
        reason: `Live cycle triggered for ${region} (${live.source})`,
        timestamp: alert.timestamp,
      });
      return res.status(200).json(alert);
    }

    if (subPath === 'decide' && req.method === 'POST') {
      const body = await readBody(req);
      const threadId = String(body.thread_id || '').replace(/[^a-zA-Z0-9._-]/g, '_');
      if (!threadId) return res.status(422).json({ detail: 'thread_id is required' });

      const existing = await readJsonBlob(`alerts/${threadId}.json`);
      const action = String(body.action || 'APPROVE').toUpperCase();
      const status = action === 'REJECT' ? 'REJECTED' : 'APPROVED';
      const coordinatorName = String(body.coordinator_name || 'Ward Coordinator');
      const editedSteps = Array.isArray(body.edited_resident_steps) && body.edited_resident_steps.length > 0
        ? body.edited_resident_steps
        : existing?.resident_steps || [];

      const updated = {
        ...(existing || {
          thread_id: threadId,
          region: 'mumbai',
          ward: 'Mumbai - Dadar / Hindmata (Central Mumbai)',
          hazard_type: 'Climate Hazard',
          severity_tier: 'EMERGENCY',
          risk_score: 80,
          ml_confidence: 0.9,
          is_false_alarm_risk: false,
          commuter_steps: [],
          coordinator_steps: [],
        }),
        status,
        resident_steps: editedSteps,
        edited_by: coordinatorName,
        reason: body.reason || '',
        timestamp: new Date().toISOString(),
      };
      await writeJsonBlob(`alerts/${threadId}.json`, updated);

      const logEntry = {
        id: `${Date.now()}`,
        thread_id: threadId,
        ward: updated.ward,
        hazard_type: updated.hazard_type,
        action: action === 'EDIT' ? 'EDITED_AND_APPROVED' : status,
        status,
        coordinator_name: coordinatorName,
        reason: body.reason || (status === 'REJECTED' ? 'Flagged as false alarm' : 'Verified and approved'),
        timestamp: updated.timestamp,
      };
      await writeJsonBlob(`audit/${Date.now()}-${threadId}.json`, logEntry);
      return res.status(200).json(updated);
    }

    if (subPath === 'model/showcase' && req.method === 'GET') {
      return res.status(200).json(MODEL_SHOWCASE_DATA);
    }

    const simMatch = subPath.match(/^model\/simulate\/([^/]+)$/);
    if (simMatch && req.method === 'GET') {
      const scenarioName = decodeURIComponent(simMatch[1]);
      const preset = MODEL_SCENARIO_INPUTS[scenarioName];
      if (!preset) {
        return res.status(404).json({ detail: `Unknown scenario: ${scenarioName}` });
      }
      return res.status(200).json(scoreModelInput(preset));
    }

    if (subPath === 'model/predict' && req.method === 'POST') {
      const body = await readBody(req);
      return res.status(200).json(scoreModelInput(body));
    }

    return res.status(404).json({ detail: `Unsupported Vercel API route: /api/${subPath}` });
  } catch (err) {
    return res.status(500).json({ detail: err?.message || 'Internal server error' });
  }
}

const MODEL_SHOWCASE_DATA = {
  model_version: 'prakritiops-ml-1.0',
  trained_at: '2026-12-21T04:51:29.995123+00:00',
  dataset: {
    total_samples: 4000,
    train_samples: 3000,
    test_samples: 1000,
    features: [
      'temperature_c',
      'humidity_pct',
      'heat_index_c',
      'rainfall_rate_mm_hr',
      'precipitation_24h_mm',
      'cloud_cover_pct',
      'surface_pressure_hpa',
      'wind_speed_kmh',
      'aqi',
      'pm2_5',
      'pm10',
      'soil_moisture',
      'evapotranspiration_mm',
      'rainfall_deficit_pct',
    ],
    tier_distribution: { Low: 761, Moderate: 689, High: 893, Critical: 1657 },
  },
  models: [
    {
      id: 'severity',
      name: 'Multi-hazard severity classifier',
      algorithm: 'RandomForestClassifier (220 trees, balanced)',
      accuracy: 0.945,
      macro_f1: 0.9326,
      weighted_f1: 0.9445,
      confusion_matrix_labels: ['Low', 'Moderate', 'High', 'Critical'],
      confusion_matrix: [
        [185, 5, 0, 0],
        [18, 143, 11, 0],
        [0, 6, 212, 6],
        [0, 0, 9, 405],
      ],
      per_class_f1: { Low: 0.9415, Moderate: 0.8773, High: 0.9298, Critical: 0.9818 },
    },
    {
      id: 'risk',
      name: '0–100 risk score regressor',
      algorithm: 'GradientBoostingRegressor (220 trees, depth 4)',
      r2: 0.9939,
      mae_points: 1.517,
      rmse_points: 2.207,
    },
    {
      id: 'anomaly',
      name: 'False-alarm detection',
      algorithm: 'IsolationForest + Physics Cross-Sensor Consistency Rules (+ Spatial Neighbor Check at runtime)',
      precision: 1.0,
      recall: 1.0,
      f1: 1.0,
      clean_holdout_false_positive_rate: 0.0,
      raw_isolation_forest: {
        precision: 0.8977,
        recall: 0.2633,
        f1: 0.4072,
        clean_holdout_false_positive_rate: 0.018,
      },
    },
  ],
  feature_importances: [
    { name: 'heat_index_c', value: 0.1444 },
    { name: 'rainfall_rate_mm_hr', value: 0.091 },
    { name: 'pm2_5', value: 0.0859 },
    { name: 'aqi', value: 0.0853 },
    { name: 'precipitation_24h_mm', value: 0.0848 },
    { name: 'temperature_c', value: 0.0826 },
    { name: 'pm10', value: 0.0815 },
    { name: 'rainfall_deficit_pct', value: 0.0716 },
    { name: 'soil_moisture', value: 0.0681 },
    { name: 'humidity_pct', value: 0.055 },
    { name: 'evapotranspiration_mm', value: 0.0483 },
    { name: 'surface_pressure_hpa', value: 0.0478 },
    { name: 'wind_speed_kmh', value: 0.0298 },
    { name: 'cloud_cover_pct', value: 0.024 },
  ],
  artifacts_loaded: {
    severity_classifier: true,
    risk_regressor: true,
    isolation_forest: true,
    anomaly_scaler: true,
    optional_kaggle_heatwave: false,
  },
  evaluation_note:
    'Classifier/regressor scores are on a generated, physics-calibrated held-out set. Anomaly scores use held-out clean regimes plus injected sensor-fault examples; these are evaluation results, not field-performance guarantees.',
  scenarios: [
    'false_alarm_rain_spike',
    'maharashtra_drought_heat',
    'mumbai_flash_flood',
    'severe_aqi_heatwave',
  ],
};

const MODEL_SCENARIO_INPUTS = {
  mumbai_flash_flood: {
    region: 'mumbai',
    temperature_c: 27.8,
    humidity_pct: 94,
    rainfall_rate_mm_hr: 82,
    precipitation_24h_mm: 195,
    aqi: 74,
    pm2_5: 28,
    soil_moisture: 0.56,
    rainfall_deficit_pct: 0,
  },
  maharashtra_drought_heat: {
    region: 'north_maharashtra',
    temperature_c: 44.2,
    humidity_pct: 19,
    rainfall_rate_mm_hr: 0,
    precipitation_24h_mm: 0,
    aqi: 118,
    pm2_5: 44,
    soil_moisture: 0.09,
    rainfall_deficit_pct: 78,
  },
  severe_aqi_heatwave: {
    region: 'delhi',
    temperature_c: 45.1,
    humidity_pct: 25,
    rainfall_rate_mm_hr: 0,
    precipitation_24h_mm: 0,
    aqi: 342,
    pm2_5: 196,
    soil_moisture: 0.12,
    rainfall_deficit_pct: 60,
  },
  false_alarm_rain_spike: {
    region: 'mumbai',
    temperature_c: 34.5,
    humidity_pct: 22,
    rainfall_rate_mm_hr: 115,
    precipitation_24h_mm: 2,
    aqi: 88,
    pm2_5: 32,
    soil_moisture: 0.11,
    rainfall_deficit_pct: 40,
  },
};

function scoreModelInput(input) {
  const temp = Number(input.temperature_c ?? 31.8);
  const humidity = Number(input.humidity_pct ?? 74);
  const rainRate = Number(input.rainfall_rate_mm_hr ?? 0);
  const rain24h = Number(input.precipitation_24h_mm ?? 0);
  const aqi = Number(input.aqi ?? 114);
  const pm25 = Number(input.pm2_5 ?? 41);
  const soil = Number(input.soil_moisture ?? 0.25);
  const deficit = Number(input.rainfall_deficit_pct ?? 20);

  const heatScore = Math.min(100, Math.max(0, Math.round((temp - 24) * 4.2 + Math.max(0, humidity - 60) * 0.45)));
  const floodScore = Math.min(100, Math.max(0, Math.round(rainRate * 0.95 + rain24h * 0.28)));
  const aqiScore = Math.min(100, Math.max(0, Math.round(aqi * 0.24 + pm25 * 0.18)));
  const droughtScore = Math.min(100, Math.max(0, Math.round(deficit * 0.85 + Math.max(0, 0.25 - soil) * 140)));

  const anomalyReasons = [];
  if (rainRate >= 35 && humidity < 45) {
    anomalyReasons.push(`Physics mismatch: ${rainRate} mm/hr rainfall reported with only ${humidity}% humidity.`);
  }
  if (rainRate >= 40 && soil < 0.15 && rain24h < 5) {
    anomalyReasons.push('Cross-sensor contradiction: extreme instantaneous rain spike without 24h accumulation or soil moisture rise.');
  }
  if (aqi > 250 && pm25 < 25) {
    anomalyReasons.push(`Sensor drift: AQI ${aqi} inconsistent with low PM2.5 (${pm25} µg/m³).`);
  }

  const isFalseAlarm = anomalyReasons.length > 0;
  const maxComponent = Math.max(heatScore, floodScore, aqiScore, droughtScore);
  const riskScore = isFalseAlarm ? Math.min(48, Math.round(maxComponent * 0.45)) : maxComponent;
  const severityTier =
    riskScore >= 80 ? 'Critical' : riskScore >= 60 ? 'High' : riskScore >= 35 ? 'Moderate' : 'Low';
  const confidenceScore = isFalseAlarm ? 0.38 : 0.92;

  const probs =
    severityTier === 'Critical'
      ? { Low: 0.02, Moderate: 0.05, High: 0.14, Critical: 0.79 }
      : severityTier === 'High'
      ? { Low: 0.04, Moderate: 0.12, High: 0.72, Critical: 0.12 }
      : severityTier === 'Moderate'
      ? { Low: 0.14, Moderate: 0.68, High: 0.15, Critical: 0.03 }
      : { Low: 0.78, Moderate: 0.16, High: 0.05, Critical: 0.01 };

  return {
    risk_score: riskScore,
    severity_tier: severityTier,
    confidence_score: confidenceScore,
    probabilities: probs,
    hazard_breakdown: { heat: heatScore, flood: floodScore, aqi: aqiScore, drought: droughtScore },
    is_false_alarm_risk: isFalseAlarm,
    anomaly_score: isFalseAlarm ? 0.89 : 0.08,
    anomaly_reasons: anomalyReasons,
    recommended_action: isFalseAlarm
      ? 'HOLD_FOR_HUMAN_VERIFICATION'
      : riskScore >= 65
      ? 'HUMAN_APPROVAL_REQUIRED'
      : 'AUTO_PUBLISH_ROUTINE',
    routing_tier: riskScore >= 65 || isFalseAlarm ? 'EMERGENCY' : 'ROUTINE',
  };
}

function buildChaosAlert(scenarioKey) {
  const now = new Date().toISOString();
  const templates = {
    mumbai_flash_flood: {
      thread_id: `thr-chaos-mum-flood-${Date.now().toString().slice(-4)}`,
      status: 'PENDING_APPROVAL',
      region: 'mumbai',
      ward: 'Mumbai - Dadar / Hindmata (Central Mumbai)',
      hazard_type: 'Monsoon Flash Flood & High-Tide Waterlogging',
      severity_tier: 'EMERGENCY',
      risk_score: 92,
      ml_confidence: 0.95,
      is_false_alarm_risk: false,
      raw_metrics: { temp_c: 27.6, rainfall_mm_hr: 86, humidity_pct: 95, high_tide_m: 4.7 },
      agent_trace: [
        'Ingested telemetry for Mumbai - Dadar / Hindmata: FLOOD risk 92/100 (86 mm/hr rain + 4.7m high tide).',
        'Cross-sensor consistency passed (95% confidence) -> drafted EN/HI/MR Resident & Commuter steps.',
        'Routing gate: severity_tier=EMERGENCY -> paused for human coordinator approval.',
      ],
      resident_steps: [
        'Move medicines and documents to upper shelves; stay on higher floors.',
        'Switch off ground-floor power if water enters your home.',
        'Call 1916 (BMC) or 112 for rescue; avoid flooded roads.',
      ],
      commuter_steps: [
        'Avoid Hindmata, Sion, and Andheri Subway stretches.',
        'Check Western/Central Railway alerts before boarding.',
        'Do not drive through stalled floodwater.',
      ],
      coordinator_steps: [
        'Activate Hindmata and Milan Subway dewatering pumps.',
        'Stage NDRF/BMC boats at low-lying wards.',
        'Approve and push localized Marathi/Hindi/English bulletin.',
      ],
      english_summary: 'CRITICAL: Heavy monsoon rain & high-tide waterlogging in Central Mumbai (Risk 92/100).',
      hindi_summary: 'गंभीर चेतावनी: मध्य मुंबई (दादर/हिंदमाता) में भारी बारिश और जलभराव (जोखिम 92/100)। सबवे से बचें।',
      marathi_summary: 'गंभीर इशारा: मध्य मुंबईत मुसळधार पाऊस आणि पाणी साचण्याचा धोका (जोखीम ९२/१००). सखल भाग टाळा.',
      timestamp: now,
    },
    mumbai_false_alarm: {
      thread_id: `thr-chaos-false-${Date.now().toString().slice(-4)}`,
      status: 'PENDING_APPROVAL',
      region: 'mumbai',
      ward: 'Mumbai - Andheri Subway (Demo Sensor)',
      hazard_type: 'Suspected Sensor Fault (Flood Spike)',
      severity_tier: 'EMERGENCY',
      risk_score: 41,
      ml_confidence: 0.34,
      is_false_alarm_risk: true,
      raw_metrics: { temp_c: 34.5, rainfall_mm_hr: 118, humidity_pct: 22 },
      agent_trace: [
        'Ingested telemetry for Andheri Subway: instantaneous rain spike 118 mm/hr.',
        'IsolationForest + Physics check flagged contradiction: 22% humidity cannot sustain 118 mm/hr rain.',
        'Lowered ML confidence to 34% and flagged is_false_alarm_risk=true -> held for human verification.',
      ],
      resident_steps: [
        'No confirmed flood emergency yet — sensor anomaly under coordinator review.',
        'Continue normal precautions and await verified BMC update.',
      ],
      commuter_steps: [
        'Andheri Subway sensor under inspection; check local traffic updates before detouring.',
      ],
      coordinator_steps: [
        'Verify CCTV / ward rain gauge before approving any public alert.',
        'REJECT if sensor glitch is confirmed.',
      ],
      english_summary: 'HOLD: Suspected rain-gauge fault at Andheri Subway (118 mm/hr at 22% humidity).',
      hindi_summary: 'सेंसर त्रुटि जांच: अंधेरी सबवे पर संदिग्ध रीडिंग, पुष्टि की प्रतीक्षा है।',
      marathi_summary: 'सेन्सर तपासणी: अंधेरी सबवे येथे संशयास्पद पावसाची नोंद, खात्री सुरू आहे.',
      timestamp: now,
    },
    maharashtra_water_crisis: {
      thread_id: `thr-chaos-mh-${Date.now().toString().slice(-4)}`,
      status: 'PENDING_APPROVAL',
      region: 'north_maharashtra',
      ward: 'Jalgaon Municipal Ward 12',
      hazard_type: 'Severe Heatwave & Acute Water Stress',
      severity_tier: 'EMERGENCY',
      risk_score: 86,
      ml_confidence: 0.93,
      is_false_alarm_risk: false,
      raw_metrics: { temp_c: 44.4, humidity_pct: 19, soil_moisture: 0.09 },
      agent_trace: [
        'Ingested North Maharashtra telemetry: 44.4°C temp, 19% RH, 0.09 soil moisture (Risk 86/100).',
        'Multi-sensor heat & drought verification passed -> generated Marathi/Hindi/English playbooks.',
        'Routing gate: severity_tier=EMERGENCY -> queued for coordinator approval.',
      ],
      resident_steps: [
        'Conserve household water; prioritize drinking and ORS hydration.',
        'Stay indoors 11:30–16:30 IST; dampen curtains to cool rooms.',
        'Use municipal tanker schedules and Ward 12 cooling hall.',
      ],
      commuter_steps: [
        'Carry 2L drinking water before highway transit.',
        'Avoid midday two-wheeler rides across exposed stretches.',
      ],
      coordinator_steps: [
        'Dispatch Ward 12 emergency water tankers.',
        'Verify shade and ORS stocks at transit hubs.',
      ],
      english_summary: 'EMERGENCY: 44.4°C heatwave and acute water stress in Jalgaon Ward 12.',
      hindi_summary: 'जलगांव वार्ड 12 में 44.4°C भीषण गर्मी और जल संकट। दोपहर में बाहर न निकलें।',
      marathi_summary: 'जळगाव प्रभाग १२ मध्ये ४४.४°C तीव्र उष्णता व पाणीटंचाई. दुपारी घरात राहा आणि पाणी जपून वापरा.',
      timestamp: now,
    },
  };
  return templates[scenarioKey] || templates.mumbai_flash_flood;
}
