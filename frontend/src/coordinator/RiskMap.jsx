import React, { useEffect, useRef, useState } from 'react';
import { Circle, MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import { LocateFixed, MapPin } from 'lucide-react';
import { WARD_COORDINATES } from '../api/mockData';
import { useCurrentLocation } from '../citizen/lib/hooks';

const REGIONS = {
  mumbai: { label: 'Mumbai (Main)', center: [19.045, 72.855], zoom: 12 },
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

function userPinIcon() {
  return L.divIcon({
    className: 'prakriti-marker-pin',
    html: `<div style="position:relative;display:flex;align-items:center;justify-content:center;width:32px;height:32px;">
      <span style="position:absolute;width:32px;height:32px;border-radius:9999px;background:rgba(37,99,235,0.22);"></span>
      <span style="width:14px;height:14px;border-radius:9999px;background:#2563eb;border:3px solid #fff;box-shadow:0 2px 8px rgba(37,99,235,0.45);"></span>
    </div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  });
}

function MapViewportSync({ region, userCoords, centerOnUserTick }) {
  const map = useMap();
  const prevRef = useRef({ region, centerOnUserTick, didAutoSnapGps: false });

  useEffect(() => {
    const timer = setTimeout(() => map.invalidateSize(), 120);
    const onResize = () => map.invalidateSize();
    window.addEventListener('resize', onResize);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', onResize);
    };
  }, [map]);

  useEffect(() => {
    const prev = prevRef.current;
    const regionChanged = prev.region !== region;
    const manualCenter = prev.centerOnUserTick !== centerOnUserTick;
    const firstGpsFix = Boolean(userCoords) && !prev.didAutoSnapGps && region === 'mumbai';

    prevRef.current = {
      region,
      centerOnUserTick,
      didAutoSnapGps: prev.didAutoSnapGps || Boolean(userCoords),
    };

    if ((manualCenter || firstGpsFix) && userCoords) {
      map.flyTo([userCoords.lat, userCoords.lng], manualCenter ? 14 : 13, { duration: 0.7 });
      return;
    }
    if (regionChanged) {
      const target = REGIONS[region] || REGIONS.mumbai;
      map.flyTo(target.center, target.zoom, { duration: 0.7 });
    }
  }, [region, userCoords, centerOnUserTick, map]);
  return null;
}

function FocusPointSync({ focusedCoords }) {
  const map = useMap();
  useEffect(() => {
    if (focusedCoords?.lat != null && focusedCoords?.lng != null) {
      map.flyTo([focusedCoords.lat, focusedCoords.lng], 15, { duration: 0.7 });
    }
  }, [focusedCoords, map]);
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
  return { lat: 19.0178, lng: 72.8478 };
}

export default function RiskMap({
  activeRegion,
  onRegionChange,
  pendingApprovals,
  liveAlerts,
  citizenReports,
  nearbyHelpRequests = [],
  focusedCoords = null,
}) {
  const allAlerts = [...pendingApprovals, ...liveAlerts].filter((a) => a.region !== 'delhi');
  const mapReports = [
    ...citizenReports.filter((report) => !report.share_with_nearby && report.region !== 'delhi'),
    ...nearbyHelpRequests
      .filter((request) => request.region !== 'delhi')
      .map((request) => ({
      id: `nearby-${request.id}`,
      ward: request.ward,
      region: request.region,
      lat: request.lat,
      lng: request.lng,
      report_type: 'SOS',
      note: request.message,
      nearby_help: true,
      responder_count: request.responder_count,
      created_offline: false,
    })),
  ];
  const { coords: userCoords, status: locationStatus, refreshLocation } = useCurrentLocation();
  const [centerOnUserTick, setCenterOnUserTick] = useState(0);

  const handleUseMyLocation = async () => {
    onRegionChange('mumbai');
    await refreshLocation();
    setCenterOnUserTick((n) => n + 1);
  };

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
              {allAlerts.length} alerts <span className="px-1 text-slate-300">·</span> {mapReports.length} community pins
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleUseMyLocation}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-bold text-blue-800 transition hover:bg-blue-100"
          >
            <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
            {locationStatus === 'granted' ? 'Center on My Location' : 'Use My Location'}
          </button>
          {Object.entries(REGIONS).map(([key, cfg]) => (
            <button
              key={key}
              type="button"
              aria-pressed={activeRegion === key}
              onClick={() => onRegionChange(key)}
              className={`min-h-11 rounded-full px-4 py-2 text-xs font-bold transition ${
                activeRegion === key
                  ? 'bg-blue-600 text-white shadow-xs shadow-blue-600/25'
                  : 'border border-slate-200 bg-slate-50 text-slate-800 hover:border-slate-300 hover:bg-slate-100'
              }`}
            >
              {cfg.label}
            </button>
          ))}
        </div>
      </div>

      <div className="h-[340px] w-full overflow-hidden rounded-2xl border border-slate-200 bg-[#e9eef2] sm:h-[420px]">
        <MapContainer
          center={userCoords && activeRegion === 'mumbai' ? [userCoords.lat, userCoords.lng] : REGIONS[activeRegion]?.center || REGIONS.mumbai.center}
          zoom={userCoords && activeRegion === 'mumbai' ? 13 : REGIONS[activeRegion]?.zoom || 12}
          style={{ height: '100%', width: '100%' }}
          className="h-full w-full"
        >
          <TileLayer
            attribution="Tiles &copy; Esri"
            url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}"
            maxNativeZoom={18}
            maxZoom={19}
          />
          <MapViewportSync region={activeRegion} userCoords={userCoords} centerOnUserTick={centerOnUserTick} />
          <FocusPointSync focusedCoords={focusedCoords} />

          {/* Live User Current Location Pin */}
          {userCoords && (
            <>
              <Circle
                center={[userCoords.lat, userCoords.lng]}
                radius={Math.min(Math.max(userCoords.accuracy || 100, 50), 1200)}
                pathOptions={{ color: '#2563eb', fillColor: '#3b82f6', fillOpacity: 0.12, weight: 1.5 }}
              />
              <Marker position={[userCoords.lat, userCoords.lng]} icon={userPinIcon()}>
                <Popup>
                  <div className="text-xs text-slate-900">
                    <div className="font-bold text-blue-700">Your Current Location</div>
                    <div>Mumbai map centered here</div>
                  </div>
                </Popup>
              </Marker>
            </>
          )}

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
          {mapReports.map((rep) => {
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
                    <div className="font-bold">
                      {rep.nearby_help ? 'Nearby SOS request' : `Citizen Report: ${rep.report_type}`}
                    </div>
                    <div>{rep.ward}</div>
                    {rep.note && <div className="mt-1 italic">"{rep.note}"</div>}
                    {rep.nearby_help && (
                      <div className="mt-1 font-semibold text-rose-700">
                        {rep.responder_count || 0} nearby response(s) · temporary approximate pin
                      </div>
                    )}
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
          <span className="h-2.5 w-2.5 rounded-full bg-blue-600" /> Your Location
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-600" /> Nearby help request
        </span>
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
