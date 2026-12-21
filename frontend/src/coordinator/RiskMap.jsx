import React, { useEffect } from 'react';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import { MapPin } from 'lucide-react';
import { WARD_COORDINATES } from '../api/mockData';

const REGIONS = {
  mumbai: { label: 'Mumbai (Main)', center: [19.045, 72.855], zoom: 12 },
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
    const target = REGIONS[region] || REGIONS.mumbai;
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
  if (lower.includes('dadar') || lower.includes('hindmata') || lower.includes('mumbai') || region === 'mumbai') {
    return { lat: 19.0178, lng: 72.8478 };
  }
  if (lower.includes('andheri')) {
    return { lat: 19.1197, lng: 72.8464 };
  }
  if (lower.includes('colaba')) {
    return { lat: 18.9067, lng: 72.8147 };
  }
  if (lower.includes('jalgaon') || region === 'north_maharashtra') {
    return { lat: 21.0077, lng: 75.5626 };
  }
  if (lower.includes('nashik')) {
    return { lat: 20.0084, lng: 73.7924 };
  }
  if (lower.includes('demo sensor') || lower.includes('anand')) {
    return { lat: 28.6469, lng: 77.316 };
  }
  return { lat: 19.0178, lng: 72.8478 };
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
    <section className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-4 shadow-sm sm:p-5">
      <div className="mb-4 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-blue-200 bg-blue-50 text-blue-600">
            <MapPin className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Ward risk map</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {allAlerts.length} alerts <span className="px-1 text-slate-300">·</span> {citizenReports.length} community reports
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {Object.entries(REGIONS).map(([key, cfg]) => (
            <button
              key={key}
              type="button"
              aria-pressed={activeRegion === key}
              onClick={() => onRegionChange(key)}
              className={`min-h-10 rounded-full px-3.5 py-2 text-xs font-bold transition ${
                activeRegion === key
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'border border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100'
              }`}
            >
              {cfg.label}
            </button>
          ))}
        </div>
      </div>

      <div className="h-[340px] w-full overflow-hidden rounded-2xl border border-slate-200 bg-[#e9eef2] sm:h-[420px]">
        <MapContainer
          center={REGIONS[activeRegion]?.center || REGIONS.mumbai.center}
          zoom={REGIONS[activeRegion]?.zoom || 12}
          className="h-full w-full"
        >
          <TileLayer
            attribution="&copy; OpenStreetMap contributors &copy; CARTO"
            url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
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
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-slate-200 pt-3 text-[11px] font-medium text-slate-600">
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
