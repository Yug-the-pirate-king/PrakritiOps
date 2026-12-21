import React, { useEffect } from 'react';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import { MapPin } from 'lucide-react';
import { WARD_COORDINATES } from '../api/mockData';

const REGIONS = {
  delhi: { label: 'Delhi NCR', center: [28.6448, 77.2167], zoom: 11 },
  north_maharashtra: { label: 'North Maharashtra (Jalgaon / Nashik)', center: [20.65, 74.7], zoom: 8 },
};

function createPinIcon(color, label) {
  return L.divIcon({
    className: 'prakriti-marker-pin',
    html: `<div style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:9999px;background:${color};border:2px solid #fff;box-shadow:0 2px 10px rgba(0,0,0,0.45);color:#fff;font-size:11px;font-weight:800;">${label}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  });
}

function MapViewportSync({ region }) {
  const map = useMap();
  useEffect(() => {
    const target = REGIONS[region] || REGIONS.delhi;
    map.flyTo(target.center, target.zoom, { duration: 0.7 });
  }, [region, map]);
  return null;
}

function resolveWardCoords(ward, region, rawMetrics) {
  if (rawMetrics?.latitude && rawMetrics?.longitude) {
    return { lat: Number(rawMetrics.latitude), lng: Number(rawMetrics.longitude) };
  }
  if (WARD_COORDINATES[ward]) return WARD_COORDINATES[ward];
  const lower = (ward || '').toLowerCase();
  if (lower.includes('jalgaon') || region === 'north_maharashtra') {
    return { lat: 21.0077, lng: 75.5626 };
  }
  if (lower.includes('nashik')) {
    return { lat: 20.0084, lng: 73.7924 };
  }
  if (lower.includes('demo sensor') || lower.includes('anand')) {
    return { lat: 28.6469, lng: 77.316 };
  }
  return { lat: 28.6289, lng: 77.2414 };
}

export default function RiskMap({ activeRegion, onRegionChange, pendingApprovals, liveAlerts, citizenReports }) {
  const allAlerts = [...pendingApprovals, ...liveAlerts];

  const getReportColor = (type) => {
    if (type === 'SOS') return '#e11d48';
    if (type === 'ROAD_BLOCKED') return '#f59e0b';
    if (type === 'WATER_SHORTAGE') return '#0284c7';
    return '#10b981';
  };

  const getReportBadge = (type) => {
    if (type === 'SOS') return 'SOS';
    if (type === 'ROAD_BLOCKED') return 'RD';
    if (type === 'WATER_SHORTAGE') return 'H2O';
    return 'OK';
  };

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4 shadow-lg">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <MapPin className="h-5 w-5 text-sky-400" />
          <div>
            <h2 className="text-base font-bold text-white">Hyperlocal Ward Risk & Ground-Truth Map</h2>
            <p className="text-xs text-slate-400">
              AI-scored ward hazards + synced offline Citizen reports ({citizenReports.length} pins)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {Object.entries(REGIONS).map(([key, cfg]) => (
            <button
              key={key}
              type="button"
              onClick={() => onRegionChange(key)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                activeRegion === key
                  ? 'bg-sky-500 text-slate-950'
                  : 'border border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500'
              }`}
            >
              {cfg.label}
            </button>
          ))}
        </div>
      </div>

      <div className="h-80 w-full overflow-hidden rounded-xl border border-slate-800">
        <MapContainer
          center={REGIONS[activeRegion]?.center || REGIONS.delhi.center}
          zoom={REGIONS[activeRegion]?.zoom || 11}
          className="h-full w-full"
        >
          <TileLayer
            attribution="&copy; OpenStreetMap contributors"
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapViewportSync region={activeRegion} />

          {/* Ward Alert Pins */}
          {allAlerts.map((alert) => {
            const coords = resolveWardCoords(alert.ward, alert.region, alert.raw_metrics);
            const isFalse = alert.is_false_alarm_risk;
            const color = isFalse
              ? '#eab308'
              : alert.status === 'PENDING_APPROVAL'
              ? '#ef4444'
              : '#10b981';
            const label = isFalse ? '!' : String(alert.risk_score || 'A');
            return (
              <Marker
                key={`alert-${alert.thread_id}`}
                position={[coords.lat, coords.lng]}
                icon={createPinIcon(color, label)}
              >
                <Popup>
                  <div className="text-xs text-slate-900">
                    <div className="font-bold">{alert.ward}</div>
                    <div className="font-semibold text-rose-700">{alert.hazard_type}</div>
                    <div>
                      Status: <strong>{alert.status}</strong> | Risk: {alert.risk_score ?? '--'}/100
                    </div>
                    <div>ML Confidence: {Math.round((alert.ml_confidence || 0) * 100)}%</div>
                  </div>
                </Popup>
              </Marker>
            );
          })}

          {/* Citizen Ground-Truth Report Pins */}
          {citizenReports.map((rep) => {
            const fallback = resolveWardCoords(rep.ward, rep.region);
            const lat = rep.lat ?? fallback.lat;
            const lng = rep.lng ?? fallback.lng;
            return (
              <Marker
                key={`rep-${rep.id}`}
                position={[lat, lng]}
                icon={createPinIcon(getReportColor(rep.report_type), getReportBadge(rep.report_type))}
              >
                <Popup>
                  <div className="text-xs text-slate-900">
                    <div className="font-bold">Citizen Report: {rep.report_type}</div>
                    <div>{rep.ward}</div>
                    {rep.note && <div className="mt-1 italic">"{rep.note}"</div>}
                    {rep.created_offline && (
                      <div className="mt-1 font-semibold text-amber-700">Synced from Offline Queue</div>
                    )}
                  </div>
                </Popup>
              </Marker>
            );
          })}
        </MapContainer>
      </div>

      {/* Legend */}
      <div className="mt-3 flex flex-wrap items-center gap-4 text-[11px] text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-red-500" /> Paused HITL Alert
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-yellow-500" /> False-Alarm Flag
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Approved / Safe
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Citizen Road Blocked
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-sky-600" /> Citizen Water Shortage
        </span>
      </div>
    </section>
  );
}
