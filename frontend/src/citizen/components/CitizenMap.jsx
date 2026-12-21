import { useEffect, useState } from 'react';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import { Compass, Minus, Plus } from 'lucide-react';

export const REGION_CENTERS = {
  MUMBAI: { lat: 19.0178, lng: 72.8478, zoom: 13, label: 'Dadar / Hindmata, Mumbai' },
  DELHI: { lat: 28.6315, lng: 77.2167, zoom: 12, label: 'Connaught Place, Delhi NCR' },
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

function MapController({ region, recenterTick, onMapReady }) {
  const map = useMap();

  useEffect(() => {
    onMapReady(map);
  }, [map, onMapReady]);

  useEffect(() => {
    const cfg = REGION_CENTERS[region] || REGION_CENTERS.MUMBAI;
    map.flyTo([cfg.lat, cfg.lng], cfg.zoom, { duration: 0.7 });
  }, [region, recenterTick, map]);

  return null;
}

export default function CitizenMap({ region, shelters = [], alerts = [] }) {
  const [mapInstance, setMapInstance] = useState(null);
  const [recenterTick, setRecenterTick] = useState(0);
  const centerCfg = REGION_CENTERS[region] || REGION_CENTERS.MUMBAI;

  const visibleShelters = shelters.filter((s) => s.region === region && s.lat != null && s.lng != null);
  const visibleAlerts = alerts.filter((a) => a.region === region);

  return (
    <div className="relative h-full w-full">
      <MapContainer
        center={[centerCfg.lat, centerCfg.lng]}
        zoom={centerCfg.zoom}
        zoomControl={false}
        className="h-full w-full"
      >
        <TileLayer
          attribution="&copy; OpenStreetMap &copy; CARTO"
          url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
        />
        <MapController
          region={region}
          recenterTick={recenterTick}
          onMapReady={setMapInstance}
        />

        {/* User / Active Ward Blue Dot */}
        <Marker position={[centerCfg.lat, centerCfg.lng]} icon={userLocationIcon()}>
          <Popup>
            <div className="text-xs text-slate-900">
              <div className="font-bold">{centerCfg.label}</div>
              <div className="text-slate-600">
                {centerCfg.lat.toFixed(4)}°N, {centerCfg.lng.toFixed(4)}°E
              </div>
            </div>
          </Popup>
        </Marker>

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
      </MapContainer>

      {/* Floating Right Map Controls (Matching Dribbble reference) */}
      <div className="pointer-events-auto absolute right-3 top-44 z-[400] flex flex-col gap-2 sm:right-5 sm:top-44">
        <button
          type="button"
          aria-label="Zoom in"
          onClick={() => mapInstance?.zoomIn()}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-md transition hover:bg-slate-50 active:scale-95"
        >
          <Plus size={18} />
        </button>
        <button
          type="button"
          aria-label="Zoom out"
          onClick={() => mapInstance?.zoomOut()}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-md transition hover:bg-slate-50 active:scale-95"
        >
          <Minus size={18} />
        </button>
        <button
          type="button"
          aria-label="Recenter map"
          onClick={() => setRecenterTick((n) => n + 1)}
          className="mt-2 flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-blue-600 shadow-md transition hover:bg-blue-50 active:scale-95"
        >
          <Compass size={18} />
        </button>
      </div>
    </div>
  );
}
