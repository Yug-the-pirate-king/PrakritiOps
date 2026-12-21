import { useEffect, useRef, useState } from 'react';
import { Circle, CircleMarker, MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import { CloudSun, Compass, Minus, Plus } from 'lucide-react';

export const REGION_CENTERS = {
  MUMBAI: { lat: 19.0760, lng: 72.8777, zoom: 12, label: 'Mumbai, Maharashtra' },
  MAHARASHTRA: { lat: 21.0077, lng: 75.5626, zoom: 11, label: 'Jalgaon, North Maharashtra' },
};

const SHELTER_COLORS = {
  COOLING: '#0284c7',
  SHELTER: '#2563eb',
  HOSPITAL: '#e11d48',
  WATER: '#0d9488',
};

function userLocationIcon() {
  return L.divIcon({
    className: 'prakriti-marker-pin',
    html: `<div style="position:relative;display:flex;align-items:center;justify-content:center;width:36px;height:36px;">
      <span style="position:absolute;width:36px;height:36px;border-radius:9999px;background:rgba(37,99,235,0.22);"></span>
      <span style="width:16px;height:16px;border-radius:9999px;background:#2563eb;border:3px solid #ffffff;box-shadow:0 2px 8px rgba(37,99,235,0.5);"></span>
    </div>`,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
  });
}

function pinIcon(bg, text) {
  return L.divIcon({
    className: 'prakriti-marker-pin',
    html: `<div style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:9999px;background:${bg};border:2.5px solid #ffffff;box-shadow:0 3px 10px rgba(15,23,42,0.28);color:#ffffff;font-size:11px;font-weight:800;">${text}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  });
}

function weatherPinIcon(status) {
  const temperature = Number.isFinite(Number(status?.temp_c))
    ? `${Math.round(Number(status.temp_c))}°`
    : '--°';
  const aqi = Number.isFinite(Number(status?.aqi))
    ? Math.round(Number(status.aqi))
    : '--';
  const risk = Number(status?.risk_score) || 0;
  const color = risk >= 75 ? '#b42318' : risk >= 50 ? '#b54708' : '#087e8b';
  return L.divIcon({
    className: 'prakriti-marker-pin',
    html: `<div style="display:flex;align-items:center;gap:5px;padding:5px 8px;border:2px solid #fff;border-radius:14px;background:${color};box-shadow:0 4px 12px rgba(15,23,42,.24);color:#fff;font-family:inherit;white-space:nowrap;">
      <span style="font-size:14px;font-weight:900;line-height:1">${temperature}</span>
      <span style="font-size:9px;font-weight:800;line-height:1">AQI ${aqi}</span>
    </div>`,
    iconSize: [92, 34],
    iconAnchor: [46, 17],
    popupAnchor: [0, -17],
  });
}

function MapController({ region, userCoords, followUser, recenterTick, weatherPosition, onMapReady }) {
  const map = useMap();
  const weatherKey = `${weatherPosition[0]}:${weatherPosition[1]}`;
  const prevStateRef = useRef({
    region,
    recenterTick,
    weatherKey,
    didAutoSnapGps: false,
  });

  useEffect(() => {
    onMapReady(map);
    const timer = setTimeout(() => map.invalidateSize(), 120);
    const onResize = () => map.invalidateSize();
    window.addEventListener('resize', onResize);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', onResize);
    };
  }, [map, onMapReady]);

  useEffect(() => {
    const prev = prevStateRef.current;
    const regionChanged = prev.region !== region;
    const manualRecenter = prev.recenterTick !== recenterTick;
    const firstGpsFix = Boolean(userCoords) && !prev.didAutoSnapGps && followUser;
    const weatherChanged = prev.weatherKey !== weatherKey;

    prevStateRef.current = {
      region,
      recenterTick,
      weatherKey,
      didAutoSnapGps: prev.didAutoSnapGps || Boolean(userCoords),
    };

    if ((manualRecenter || firstGpsFix || (regionChanged && followUser)) && userCoords) {
      map.flyTo([userCoords.lat, userCoords.lng], 14, { duration: 0.7 });
      return;
    }

    if (!userCoords && weatherChanged) {
      map.flyTo(weatherPosition, 13, { duration: 0.7 });
      return;
    }

    if (regionChanged || manualRecenter) {
      const cfg = REGION_CENTERS[region] || REGION_CENTERS.MUMBAI;
      map.flyTo([cfg.lat, cfg.lng], cfg.zoom, { duration: 0.7 });
    }
  }, [region, userCoords, followUser, recenterTick, weatherKey, weatherPosition, map]);

  return null;
}

function RouteViewportSync({ route }) {
  const map = useMap();
  useEffect(() => {
    if (route?.positions?.length > 1) {
      map.fitBounds(route.positions, { padding: [72, 72], maxZoom: 15, animate: true });
    }
  }, [map, route?.positions]);
  return null;
}

export default function CitizenMap({
  region = 'MUMBAI',
  shelters = [],
  alerts = [],
  nearbyHelpRequests = [],
  roadRoute = null,
  userCoords = null,
  onLocateMe,
  onShowRoute,
  compactControls = false,
  dailyStatus = null,
}) {
  const [mapInstance, setMapInstance] = useState(null);
  const [recenterTick, setRecenterTick] = useState(0);
  const [followUser, setFollowUser] = useState(true);
  const centerCfg = REGION_CENTERS[region] || REGION_CENTERS.MUMBAI;
  const weatherSource = String(dailyStatus?.source || '').toLowerCase();
  const weatherIsLive = weatherSource.includes('open-meteo') || weatherSource.includes('openaq');

  useEffect(() => {
    setFollowUser(region === 'MUMBAI');
  }, [region]);

  const weatherPosition = [
    Number(dailyStatus?.latitude ?? centerCfg.lat),
    Number(dailyStatus?.longitude ?? centerCfg.lng),
  ];
  const hasWeatherPoint = weatherPosition.every(Number.isFinite);
  const initialCenter = userCoords
    ? [userCoords.lat, userCoords.lng]
    : hasWeatherPoint
    ? weatherPosition
    : [centerCfg.lat, centerCfg.lng];
  const initialZoom = userCoords ? 14 : dailyStatus?.latitude != null ? 13 : centerCfg.zoom;

  const visibleShelters = shelters.filter(
    (s) => s.region === region && s.lat != null && s.lng != null,
  );
  const visibleAlerts = alerts.filter((a) => a.region === region);
  const visibleNearbyHelp = nearbyHelpRequests.filter((request) => {
    const requestRegion = String(request.region || '').toUpperCase();
    const normalized = requestRegion === 'NORTH_MAHARASHTRA' ? 'MAHARASHTRA' : requestRegion;
    return normalized === region;
  });

  const handleRecenter = async () => {
    setFollowUser(true);
    if (onLocateMe) {
      await onLocateMe();
    }
    setRecenterTick((n) => n + 1);
  };

  return (
    <div className="relative h-full min-h-[240px] w-full">
      <MapContainer
        center={initialCenter}
        zoom={initialZoom}
        zoomControl={false}
        style={{ height: '100%', width: '100%', minHeight: '240px' }}
        className="h-full w-full"
      >
        <TileLayer
          attribution="Tiles &copy; Esri"
          url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}"
          maxNativeZoom={18}
          maxZoom={19}
        />
        <MapController
          region={region}
          userCoords={userCoords}
          followUser={followUser}
          recenterTick={recenterTick}
          weatherPosition={weatherPosition}
          onMapReady={setMapInstance}
        />
        <RouteViewportSync route={roadRoute} />

        {dailyStatus && Number.isFinite(weatherPosition[0]) && Number.isFinite(weatherPosition[1]) && (
          <Marker
            position={weatherPosition}
            icon={weatherPinIcon(dailyStatus)}
            title={weatherIsLive ? 'Live ward weather' : 'Cached weather sample'}
            zIndexOffset={400}
          >
            <Popup>
              <div className="min-w-44 text-xs text-slate-900">
                <div className="font-extrabold text-cyan-800">
                  {weatherIsLive ? 'Live ward weather' : 'Cached weather sample'}
                </div>
                <div className="mt-0.5 font-semibold">{dailyStatus.ward}</div>
                <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-slate-700">
                  <span>Temperature</span><strong>{dailyStatus.temp_c}°C</strong>
                  <span>Feels like</span><strong>{dailyStatus.heat_index_c ?? dailyStatus.temp_c}°C</strong>
                  <span>Humidity</span><strong>{dailyStatus.humidity_pct}%</strong>
                  <span>AQI</span><strong>{Math.round(dailyStatus.aqi)}</strong>
                  <span>Rain</span><strong>{dailyStatus.rainfall_rate_mm_hr ?? 0} mm/h</strong>
                  <span>Wind</span><strong>{dailyStatus.wind_speed_kmh ?? 0} km/h</strong>
                </div>
                <div className="mt-2 border-t border-slate-200 pt-1.5 text-[10px] text-slate-500">
                  Source: {dailyStatus.source || 'cached'} ·{' '}
                  {dailyStatus.updated_at
                    ? new Date(dailyStatus.updated_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                    : 'time unavailable'}
                </div>
              </div>
            </Popup>
          </Marker>
        )}

        {roadRoute?.positions?.length > 1 && (
          <>
            <Polyline
              positions={roadRoute.positions}
              pathOptions={{
                color: roadRoute.status === 'ready' ? '#1d4ed8' : '#64748b',
                weight: 6,
                opacity: 0.9,
                dashArray: roadRoute.status === 'ready' ? undefined : '8 9',
              }}
            />
            {roadRoute.origin && (
              <CircleMarker
                center={[roadRoute.origin.lat, roadRoute.origin.lng]}
                radius={8}
                pathOptions={{ color: '#ffffff', weight: 3, fillColor: '#2563eb', fillOpacity: 1 }}
              >
                <Popup>Route starts here</Popup>
              </CircleMarker>
            )}
            {roadRoute.destination && (
              <CircleMarker
                center={[roadRoute.destination.lat, roadRoute.destination.lng]}
                radius={9}
                pathOptions={{ color: '#ffffff', weight: 3, fillColor: '#D92D20', fillOpacity: 1 }}
              >
                <Popup>{roadRoute.destinationLabel || 'Help location'}</Popup>
              </CircleMarker>
            )}
          </>
        )}

        {/* User Current GPS Location (with accuracy circle) or Mumbai Fallback Dot */}
        {userCoords ? (
          <>
            <Circle
              center={[userCoords.lat, userCoords.lng]}
              radius={Math.min(Math.max(userCoords.accuracy || 100, 50), 1200)}
              pathOptions={{
                color: '#2563eb',
                fillColor: '#3b82f6',
                fillOpacity: 0.14,
                weight: 1.5,
              }}
            />
            <Marker position={[userCoords.lat, userCoords.lng]} icon={userLocationIcon()}>
              <Popup>
                <div className="text-xs text-slate-900">
                  <div className="font-bold text-blue-700">Your Current Location</div>
                  <div className="text-slate-600">Using live browser location</div>
                </div>
              </Popup>
            </Marker>
          </>
        ) : (
          <Marker position={[centerCfg.lat, centerCfg.lng]} icon={userLocationIcon()}>
            <Popup>
              <div className="text-xs text-slate-900">
                <div className="font-bold">{centerCfg.label}</div>
                <div className="text-slate-600">Default Mumbai center</div>
              </div>
            </Popup>
          </Marker>
        )}

        {/* Cached Safe Shelters */}
        {visibleShelters.map((place) => (
          <Marker
            key={place.id}
            position={[place.lat, place.lng]}
            icon={pinIcon(SHELTER_COLORS[place.type] || '#2563eb', place.type?.[0] || 'S')}
          >
            <Popup>
              <div className="space-y-1.5 text-xs text-slate-900">
                <div className="font-bold">{place.name}</div>
                <div className="text-slate-600">{place.type}</div>
                {onShowRoute && (
                  <button
                    type="button"
                    onClick={() => onShowRoute({ lat: place.lat, lng: place.lng, label: place.name })}
                    className="mt-1 inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-blue-700"
                  >
                    Show Safe Route
                  </button>
                )}
              </div>
            </Popup>
          </Marker>
        ))}

        {/* Active Hazard Alerts */}
        {visibleAlerts.map((alert, idx) => (
          <Marker
            key={alert.thread_id}
            position={[centerCfg.lat + (idx + 1) * 0.008, centerCfg.lng - (idx + 1) * 0.006]}
            icon={pinIcon('#ef4444', '!')}
          >
            <Popup>
              <div className="text-xs text-slate-900">
                <div className="font-bold text-rose-600">{alert.hazard_type}</div>
                <div>{alert.ward}</div>
              </div>
            </Popup>
          </Marker>
        ))}

        {/* Nearby SOS pins use coarse, short-lived coordinates shared by consent. */}
        {visibleNearbyHelp.map((request) => (
          <Marker
            key={`nearby-help-${request.id}`}
            position={[request.lat, request.lng]}
            icon={pinIcon('#D92D20', 'SOS')}
          >
            <Popup>
              <div className="max-w-56 space-y-1.5 text-xs text-slate-900">
                <div className="font-extrabold text-rose-700">Nearby SOS · {request.ward}</div>
                <p className="leading-relaxed">{request.message}</p>
                <div className="font-semibold text-slate-600">
                  {request.responder_count || 0} nearby response(s) · approximate pin
                </div>
                {onShowRoute && (
                  <button
                    type="button"
                    onClick={() => onShowRoute({ lat: request.lat, lng: request.lng, label: request.ward, mode: 'foot' })}
                    className="mt-1 inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-rose-700"
                  >
                    Show Route on Map
                  </button>
                )}
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>

      {/* Floating Right Map Controls (vertically centered on edge so never obscured by top bar) */}
      <div
        role="group"
        aria-label="Map controls"
        className={`pointer-events-auto absolute z-[400] flex flex-col gap-2 ${
          compactControls ? 'right-3 top-3' : 'right-3 top-1/2 -translate-y-1/2 sm:right-5'
        }`}
      >
        <button
          type="button"
          aria-label="Zoom in"
          onClick={() => mapInstance?.zoomIn()}
          className="flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-800 shadow-md transition hover:bg-slate-50 active:scale-95"
        >
          <Plus size={19} aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="Zoom out"
          onClick={() => mapInstance?.zoomOut()}
          className="flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-800 shadow-md transition hover:bg-slate-50 active:scale-95"
        >
          <Minus size={19} aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="Center on my current location"
          title="Center on my current location"
          onClick={handleRecenter}
          className="mt-1 flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white text-blue-700 shadow-md transition hover:bg-blue-50 active:scale-95"
        >
          <Compass size={19} aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="Center on live weather station"
          title="Center on live weather station"
          onClick={() => mapInstance?.flyTo(weatherPosition, 13, { duration: 0.7 })}
          className="flex h-11 w-11 items-center justify-center rounded-full border border-cyan-200 bg-white text-cyan-800 shadow-md transition hover:bg-cyan-50 active:scale-95"
        >
          <CloudSun size={19} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
