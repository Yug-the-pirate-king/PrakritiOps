import { useState } from "react";
import {
  LayoutDashboard, Map, ClipboardCheck, ScrollText, Bell, Leaf,
  Siren, Clock, TriangleAlert, CircleCheck, Check, X,
} from "lucide-react";

const NAV = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "map", label: "Risk Map", icon: Map },
  { id: "queue", label: "Approval Queue", icon: ClipboardCheck },
  { id: "audit", label: "Audit Log", icon: ScrollText },
];

const ALERTS = [
  { id: "AL-2041", title: "Flash flooding near the rail underpass", ward: "Ward 12, Riverside", severity: "Critical", time: "6 min ago" },
  { id: "AL-2040", title: "Retaining wall cracks on hill slope", ward: "Ward 7, Hillview", severity: "High", time: "19 min ago" },
  { id: "AL-2038", title: "Storm drain blocked, water rising", ward: "Ward 3, Market Yard", severity: "High", time: "34 min ago" },
  { id: "AL-2035", title: "Fallen tree blocking ambulance route", ward: "Ward 9, Lake Road", severity: "Moderate", time: "52 min ago" },
];

const DECISIONS = [
  { id: "DC-118", action: "Evacuate 140 households to Municipal School No. 4", ward: "Ward 12", reason: "River gauge is 0.3 m below the danger mark and rising." },
  { id: "DC-117", action: "Deploy two dewatering pumps", ward: "Ward 3", reason: "Standing water is approaching the electrical substation." },
  { id: "DC-116", action: "Close Hillview Road to heavy vehicles", ward: "Ward 7", reason: "Slope inspection reported new cracks after overnight rain." },
];

const WARDS = [
  { name: "Ward 12, Riverside", risk: "Critical", score: 91 },
  { name: "Ward 7, Hillview", risk: "High", score: 78 },
  { name: "Ward 3, Market Yard", risk: "High", score: 72 },
  { name: "Ward 9, Lake Road", risk: "Moderate", score: 54 },
  { name: "Ward 5, Old Town", risk: "Low", score: 23 },
  { name: "Ward 1, Station Area", risk: "Low", score: 18 },
];

const INITIAL_LOG = [
  { id: 1, time: "08:42", text: "Rescue team 2 dispatched to Ward 12" },
  { id: 2, time: "08:15", text: "Public advisory sent for low-lying areas" },
  { id: 3, time: "07:50", text: "Incident AL-2029 marked resolved" },
];

const css = `
.po { --ink:#14312b; --muted:#5d726c; --bg:#eef3f1; --card:#fff; --line:#d5e0dc; --brand:#0f3d34;
  --Critical:#b3261e; --High:#b45309; --Moderate:#806600; --Low:#1d7a4f;
  display:flex; min-height:100vh; background:var(--bg); color:var(--ink); font-family:"IBM Plex Sans",system-ui,sans-serif; }
.po * { box-sizing:border-box; margin:0; padding:0; }
.po button { font:inherit; cursor:pointer; }
.po button:focus-visible { outline:3px solid #e9a23b; outline-offset:2px; }
.po-side { width:232px; flex-shrink:0; background:var(--brand); color:#fff; padding:24px 14px; }
.po-brand { display:flex; align-items:center; gap:10px; font-size:20px; font-weight:700; padding:0 10px 28px; }
.po-nav { display:flex; flex-direction:column; gap:4px; }
.po-nav button { display:flex; align-items:center; gap:10px; width:100%; padding:11px 12px; border:0; border-radius:6px; background:none; color:#bcd5ce; text-align:left; white-space:nowrap; }
.po-nav button[aria-current="page"] { background:#1d584b; color:#fff; font-weight:600; }
.po-main { flex:1; min-width:0; }
.po-head { display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; padding:18px 28px; background:var(--card); border-bottom:1px solid var(--line); }
.po-head h1 { font-size:21px; }
.po-status { display:flex; align-items:center; gap:8px; margin-top:4px; font-size:14px; color:var(--High); font-weight:600; }
.po-dot { width:9px; height:9px; border-radius:50%; background:currentColor; }
.po .po-bell { position:relative; padding:9px; border:1px solid var(--line); border-radius:8px; background:none; color:var(--ink); }
.po-count { position:absolute; top:-7px; right:-7px; min-width:19px; border-radius:10px; background:var(--Critical); color:#fff; font-size:11px; line-height:19px; }
.po-body { padding:24px 28px; display:grid; gap:20px; }
.po-stats { display:grid; grid-template-columns:repeat(auto-fit,minmax(170px,1fr)); background:var(--card); border:1px solid var(--line); border-radius:10px; }
.po-stat { padding:18px 20px; border-left:4px solid var(--c); }
.po-stat span { display:flex; align-items:center; gap:8px; color:var(--muted); font-size:14px; }
.po-stat strong { display:block; font-size:32px; margin-top:6px; }
.po-cols { display:grid; grid-template-columns:repeat(auto-fit,minmax(320px,1fr)); gap:20px; align-items:start; }
.po-panel { background:var(--card); border:1px solid var(--line); border-radius:10px; padding:20px; }
.po-panel h2 { font-size:16px; margin-bottom:6px; }
.po-row { display:flex; justify-content:space-between; align-items:flex-start; gap:14px; padding:14px 0; border-top:1px solid var(--line); }
.po-row p { font-size:13px; color:var(--muted); margin-top:4px; line-height:1.45; }
.po-tag { flex-shrink:0; font-size:12px; font-weight:700; color:var(--c); border:1px solid var(--c); border-radius:4px; padding:3px 8px; }
.po-actions { display:flex; gap:8px; margin-top:10px; }
.po-actions button { display:flex; align-items:center; gap:5px; padding:6px 12px; border-radius:6px; border:1px solid var(--brand); background:var(--brand); color:#fff; font-size:13px; }
.po-actions button + button { background:none; color:var(--ink); border-color:var(--line); }
@media (max-width:760px) {
  .po { flex-direction:column; }
  .po-side { width:100%; padding:14px; }
  .po-brand { padding-bottom:12px; }
  .po-nav { flex-direction:row; overflow-x:auto; }
  .po-body, .po-head { padding:16px; }
  .po-cols { grid-template-columns:1fr; }
}
`;

const tone = (level) => ({ "--c": `var(--${level})` });

export default function CoordinatorApp() {
  const [view, setView] = useState("overview");
  const [pending, setPending] = useState(DECISIONS);
  const [log, setLog] = useState(INITIAL_LOG);

  const decide = (decision, verdict) => {
    setPending((items) => items.filter((d) => d.id !== decision.id));
    const time = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
    setLog((items) => [{ id: decision.id, time, text: `${verdict}: ${decision.action} (${decision.ward})` }, ...items]);
  };

  const stats = [
    { label: "Active Alerts", value: ALERTS.length, icon: Siren, level: "Critical" },
    { label: "Pending Approvals", value: pending.length, icon: Clock, level: "High" },
    { label: "High Risk Wards", value: WARDS.filter((w) => w.score >= 70).length, icon: TriangleAlert, level: "High" },
    { label: "Resolved Incidents", value: 27, icon: CircleCheck, level: "Low" },
  ];

  const alertsPanel = (
    <section className="po-panel">
      <h2>Recent Alerts</h2>
      {ALERTS.map((a) => (
        <div className="po-row" key={a.id}>
          <div>
            <strong>{a.title}</strong>
            <p>{a.ward}, {a.time} ({a.id})</p>
          </div>
          <span className="po-tag" style={tone(a.severity)}>{a.severity}</span>
        </div>
      ))}
    </section>
  );

  const decisionsPanel = (
    <section className="po-panel">
      <h2>Pending Decisions</h2>
      {pending.length === 0 && <p className="po-row">All decisions are reviewed. See the Audit Log for the record.</p>}
      {pending.map((d) => (
        <div className="po-row" key={d.id}>
          <div>
            <strong>{d.action}</strong>
            <p>{d.ward}. {d.reason}</p>
            <div className="po-actions">
              <button type="button" onClick={() => decide(d, "Approved")}><Check size={14} /> Approve</button>
              <button type="button" onClick={() => decide(d, "Rejected")}><X size={14} /> Reject</button>
            </div>
          </div>
        </div>
      ))}
    </section>
  );

  return (
    <div className="po">
      <style>{css}</style>

      <aside className="po-side">
        <div className="po-brand"><Leaf size={24} /> PrakritiOps</div>
        <nav className="po-nav" aria-label="Main">
          {NAV.map(({ id, label, icon: Icon }) => (
            <button type="button" key={id} onClick={() => setView(id)} aria-current={view === id ? "page" : undefined}>
              <Icon size={18} /> {label}
            </button>
          ))}
        </nav>
      </aside>

      <main className="po-main">
        <header className="po-head">
          <div>
            <h1>Coordinator Command Center</h1>
            <div className="po-status" role="status">
              <span className="po-dot" /> Heightened alert: monsoon response active
            </div>
          </div>
          <button type="button" className="po-bell" onClick={() => setView("queue")} aria-label={`${pending.length} pending approvals`}>
            <Bell size={20} />
            {pending.length > 0 && <span className="po-count">{pending.length}</span>}
          </button>
        </header>

        <div className="po-body">
          {view === "overview" && (
            <>
              <div className="po-stats">
                {stats.map(({ label, value, icon: Icon, level }) => (
                  <div className="po-stat" key={label} style={tone(level)}>
                    <span><Icon size={16} /> {label}</span>
                    <strong>{value}</strong>
                  </div>
                ))}
              </div>
              <div className="po-cols">{alertsPanel}{decisionsPanel}</div>
            </>
          )}

          {view === "map" && (
            <section className="po-panel">
              <h2>Ward Risk Levels</h2>
              {WARDS.map((w) => (
                <div className="po-row" key={w.name}>
                  <div>
                    <strong>{w.name}</strong>
                    <p>Risk score {w.score} out of 100</p>
                  </div>
                  <span className="po-tag" style={tone(w.risk)}>{w.risk}</span>
                </div>
              ))}
            </section>
          )}

          {view === "queue" && decisionsPanel}

          {view === "audit" && (
            <section className="po-panel">
              <h2>Audit Log</h2>
              {log.map((entry) => (
                <div className="po-row" key={entry.id}>
                  <span>{entry.text}</span>
                  <p>{entry.time}</p>
                </div>
              ))}
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
