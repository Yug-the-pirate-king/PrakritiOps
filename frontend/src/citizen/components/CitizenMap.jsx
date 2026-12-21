import { useEffect, useRef, useState } from 'react';
import { Circle, MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import { Compass, Minus, Plus } from 'lucide-react';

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

function MapController({ region, userCoords, followUser, recenterTick, onMapReady }) {
  const map = useMap();
  const prevStateRef = useRef({ region, recenterTick, didAutoSnapGps: false });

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

    prevStateRef.current = {
      region,
      recenterTick,
      didAutoSnapGps: prev.didAutoSnapGps || Boolean(userCoords),
    };

    if ((manualRecenter || firstGpsFix || (regionChanged && followUser)) && userCoords) {
      map.flyTo([userCoords.lat, userCoords.lng], 14, { duration: 0.7 });
      return;
    }

    if (regionChanged || manualRecenter) {
      const cfg = REGION_CENTERS[region] || REGION_CENTERS.MUMBAI;
      map.flyTo([cfg.lat, cfg.lng], cfg.zoom, { duration: 0.7 });
    }
  }, [region, userCoords, followUser, recenterTick, map]);

  return null;
}

export default function CitizenMap({
  region = 'MUMBAI',
  shelters = [],
  alerts = [],
  nearbyHelpRequests = [],
  userCoords = null,
  onLocateMe,
  compactControls = false,
}) {
  const [mapInstance, setMapInstance] = useState(null);
  const [recenterTick, setRecenterTick] = useState(0);
  const [followUser, setFollowUser] = useState(true);
  const centerCfg = REGION_CENTERS[region] || REGION_CENTERS.MUMBAI;

  useEffect(() => {
    setFollowUser(region === 'MUMBAI');
  }, [region]);

  const initialCenter = userCoords
    ? [userCoords.lat, userCoords.lng]
    : [centerCfg.lat, centerCfg.lng];
  const initialZoom = userCoords ? 14 : centerCfg.zoom;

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
          onMapReady={setMapInstance}
        />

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
              <div className="text-xs text-slate-900">
                <div className="font-bold">{place.name}</div>
                <div className="text-slate-600">{place.type}</div>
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
              <div className="max-w-56 text-xs text-slate-900">
                <div className="font-extrabold text-rose-700">Nearby SOS · {request.ward}</div>
                <p className="mt-1 leading-relaxed">{request.message}</p>
                <div className="mt-2 font-semibold text-slate-600">
                  {request.responder_count || 0} nearby response(s) · approximate pin
                </div>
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
      </div>
    </div>
  );
}
