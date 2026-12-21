// frontend/src/coordinator/RiskMap.jsx
// Requires: leaflet, react-leaflet, lucide-react
import { useEffect, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { TriangleAlert } from "lucide-react";

const RISK = {
  Critical: { color: "#c62828", text: "#fff" },
  High: { color: "#e8710a", text: "#1b1b1b" },
  Moderate: { color: "#f5c518", text: "#1b1b1b" },
  Low: { color: "#2e7d32", text: "#fff" },
};

// All wards, scores, coordinates and reports below are illustrative mock data.
const REGIONS = {
  delhi: {
    label: "Delhi NCR",
    wards: [
      { id: "d-12", name: "Ward 12", level: "Critical", score: 91, hazard: "Flash Flood", position: [28.6692, 77.249] },
      { id: "d-7", name: "Ward 7", level: "High", score: 78, hazard: "Heavy Rain", position: [28.7041, 77.1025] },
      { id: "d-3", name: "Ward 3", level: "High", score: 72, hazard: "Waterlogging", position: [28.4595, 77.0266] },
    ],
    reports: [
      { id: "r-1", title: "Underpass flooded", location: "Near Minto Bridge, New Delhi", status: "Unverified", position: [28.6335, 77.2258] },
      { id: "r-2", title: "Road blocked by fallen tree", location: "Lodhi Road, New Delhi", status: "Awaiting field check", position: [28.5912, 77.2273] },
    ],
  },
  maharashtra: {
    label: "North Maharashtra",
    wards: [
      { id: "m-nsk", name: "Nashik", level: "High", score: 76, hazard: "Water Scarcity", position: [19.9975, 73.7898] },
      { id: "m-jlg", name: "Jalgaon", level: "Critical", score: 88, hazard: "Drought Risk", position: [21.0077, 75.5626] },
      { id: "m-dhl", name: "Dhule", level: "Moderate", score: 55, hazard: "Water Scarcity", position: [20.9042, 74.7749] },
    ],
    reports: [
      { id: "r-3", title: "Water level rising", location: "Godavari riverfront, Panchavati, Nashik", status: "Unverified", position: [20.0083, 73.7925] },
    ],
  },
};

const pin = (className, html, size) =>
  L.divIcon({
    className: "rm-pin",
    html: `<span class="${className}">${html}</span>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
  });

const wardIcon = ({ level, score }) =>
  pin(`rm-ward rm-${level}`, score, 38);

const reportIcon = pin("rm-report", "<b>!</b>", 28);

const boundsFor = ({ wards, reports }) =>
  [...wards, ...reports].map((item) => item.position);

const FIT = { padding: [40, 40], maxZoom: 12 };

// MapContainer props are read only once, so region changes are applied here.
function FitRegion({ regionKey }) {
  const map = useMap();
  useEffect(() => {
    map.closePopup();
    map.invalidateSize();
    map.fitBounds(boundsFor(REGIONS[regionKey]), FIT);
  }, [map, regionKey]);
  return null;
}

const css = `
.rm-root { color:#14312b; font-family:"IBM Plex Sans",system-ui,sans-serif; display:grid; gap:14px; width:100%; }
.rm-root * { box-sizing:border-box; }
.rm-root h2, .rm-root h3 { margin:0; }
.rm-head { display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:12px; }
.rm-switch { display:flex; flex-wrap:wrap; gap:8px; }
.rm-switch button { font:inherit; padding:9px 16px; border:1px solid #0f3d34; border-radius:6px; background:#fff; color:#0f3d34; cursor:pointer; }
.rm-switch button[aria-pressed="true"] { background:#0f3d34; color:#fff; font-weight:600; }
.rm-switch button:focus-visible { outline:3px solid #e9a23b; outline-offset:2px; }
.rm-notice { display:flex; gap:10px; align-items:flex-start; padding:10px 14px; background:#fff6df; border:1px solid #d9a21b; border-radius:8px; font-size:14px; line-height:1.45; }
.rm-notice svg { flex-shrink:0; margin-top:2px; }
.rm-card { background:#fff; border:1px solid #d5e0dc; border-top:4px solid #0f3d34; border-radius:10px; padding:12px; }
.rm-map { height:clamp(360px,60vh,640px); width:100%; border-radius:6px; isolation:isolate; }
.rm-legend { display:flex; flex-wrap:wrap; gap:16px; padding-top:12px; font-size:13px; }
.rm-legend span { display:flex; align-items:center; gap:6px; }
.rm-swatch { width:13px; height:13px; border-radius:50%; }
.rm-swatch-report { width:13px; height:13px; background:#fff; border:2px dashed #0f3d34; }
.rm-list { display:grid; grid-template-columns:repeat(auto-fit,minmax(200px,1fr)); gap:10px; padding:0; margin:0; list-style:none; }
.rm-list li { background:#fff; border:1px solid #d5e0dc; border-radius:8px; padding:12px 14px; font-size:14px; }
.rm-badge { display:inline-block; margin-top:8px; padding:3px 8px; border-radius:4px; font-size:12px; font-weight:700; }
.rm-pin { background:none; border:0; }
.rm-ward, .rm-report { display:flex; align-items:center; justify-content:center; width:100%; height:100%; box-shadow:0 2px 6px rgba(0,0,0,.4); font-weight:700; }
.rm-ward { border-radius:50%; border:3px solid #fff; font-size:13px; }
.rm-report { border:2px dashed #0f3d34; border-radius:5px; background:#fff; color:#0f3d34; font-size:16px; }
${Object.entries(RISK)
  .map(([level, { color, text }]) => `.rm-${level} { background:${color}; color:${text}; }`)
  .join("\n")}
/* Keeps popup spacing intact if a parent applies a global margin/padding reset. */
.rm-root .leaflet-popup-content-wrapper { padding:1px; }
.rm-root .leaflet-popup-content { margin:13px 24px 13px 18px; line-height:1.5; }
.rm-root .leaflet-control-attribution { padding:0 5px; }
`;

export default function RiskMap() {
  const [regionKey, setRegionKey] = useState("delhi");
  const region = REGIONS[regionKey];

  return (
    <section className="rm-root" aria-labelledby="rm-title">
      <style>{css}</style>

      <div className="rm-head">
        <h2 id="rm-title">Ward Risk Map</h2>
        <div className="rm-switch" role="group" aria-label="Select region">
          {Object.entries(REGIONS).map(([key, { label }]) => (
            <button
              key={key}
              type="button"
              aria-pressed={regionKey === key}
              aria-label={`Show ${label} on the map`}
              onClick={() => setRegionKey(key)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="rm-notice" role="note">
        <TriangleAlert size={18} aria-hidden="true" />
        <span>
          <strong>Prototype with mock data.</strong> Risk scores and citizen reports are not live or
          verified. Do not use this map for emergency decisions.
        </span>
      </div>

      <div className="rm-card">
        <MapContainer
          className="rm-map"
          bounds={boundsFor(REGIONS.delhi)}
          boundsOptions={FIT}
          scrollWheelZoom={false}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <FitRegion regionKey={regionKey} />

          {region.wards.map((ward) => (
            <Marker
              key={ward.id}
              position={ward.position}
              icon={wardIcon(ward)}
              title={`${ward.name}: ${ward.level} risk, ${ward.hazard}, score ${ward.score}`}
            >
              <Popup>
                <strong>{ward.name}</strong>
                <br />
                Hazard: {ward.hazard}
                <br />
                Risk: {ward.level}, score {ward.score}/100
                <br />
                <em>Mock assessment</em>
              </Popup>
            </Marker>
          ))}

          {region.reports.map((report) => (
            <Marker
              key={report.id}
              position={report.position}
              icon={reportIcon}
              title={`Mock citizen report: ${report.title}`}
              zIndexOffset={500}
            >
              <Popup>
                <strong>{report.title}</strong>
                <br />
                Location: {report.location}
                <br />
                Status: {report.status}
                <br />
                <em>Mock citizen report, not verified emergency information</em>
              </Popup>
            </Marker>
          ))}
        </MapContainer>

        <div className="rm-legend" aria-label="Map legend">
          {Object.entries(RISK).map(([level, { color }]) => (
            <span key={level}>
              <i className="rm-swatch" style={{ background: color }} />
              {level}
            </span>
          ))}
          <span>
            <i className="rm-swatch-report" />
            Citizen report (mock)
          </span>
        </div>
      </div>

      <ul className="rm-list" aria-label={`${region.label} ward risks`}>
        {region.wards.map((ward) => (
          <li key={ward.id}>
            <strong>{ward.name}</strong>
            <div>{ward.hazard}</div>
            <span className={`rm-badge rm-${ward.level}`}>
              {ward.level}, {ward.score}/100
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
