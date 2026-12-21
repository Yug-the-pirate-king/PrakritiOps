// frontend/src/coordinator/ApprovalQueue.jsx
// Prototype only: nothing here sends or broadcasts a message.
// Decisions live in component state and reset if the component unmounts.
import { useRef, useState } from "react";
import { Check, Pencil, X, ShieldAlert, ClipboardCheck, TriangleAlert } from "lucide-react";

// Illustrative mock data, standing in for AI-generated alerts.
const MOCK_ALERTS = [
  {
    id: "AL-2041",
    threadId: "mock-thread-AL-2041",
    title: "Flash Flood",
    ward: "Ward 12, Riverside",
    severity: "Critical",
    confidence: 94,
    falseAlarm: "Low",
    steps: [
      "Alert residents in low-lying streets.",
      "Coordinate evacuation to Municipal School No. 4.",
      "Dispatch rescue personnel to the affected underpass.",
    ],
  },
  {
    id: "AL-2040",
    threadId: "mock-thread-AL-2040",
    title: "Heavy Rain / Slope Instability",
    ward: "Ward 7, Hillview",
    severity: "High",
    confidence: 82,
    falseAlarm: "Medium",
    steps: [
      "Restrict heavy vehicle movement.",
      "Request a field inspection of the slope.",
      "Notify nearby residents of the precautionary route.",
    ],
  },
  {
    id: "AL-2042",
    threadId: "mock-thread-AL-2042",
    title: "Waterlogging",
    ward: "Ward 3, Market Yard",
    severity: "High",
    confidence: 67,
    falseAlarm: "High",
    steps: [
      "Request ground verification.",
      "Inspect nearby storm drains.",
      "Prepare a temporary traffic diversion.",
    ],
  },
];

const OUTCOME = {
  APPROVE: "approved",
  EDIT: "edited and approved",
  REJECT: "rejected",
};

const numbered = (steps) => steps.map((step, i) => `${i + 1}. ${step}`).join("\n");

function AlertCard({ alert, onSubmit }) {
  const [mode, setMode] = useState(null); // null | "APPROVE" | "EDIT" | "REJECT"
  const [plan, setPlan] = useState(() => numbered(alert.steps));
  const [reason, setReason] = useState("");
  const triggers = useRef({});

  const cancel = () => {
    const previous = mode;
    setMode(null);
    setPlan(numbered(alert.steps));
    setReason("");
    // Return focus to the button that opened the panel.
    setTimeout(() => triggers.current[previous]?.focus(), 0);
  };

  const submit = (event) => {
    event.preventDefault();
    if (mode === "EDIT" && !plan.trim()) return;
    if (mode === "REJECT" && !reason.trim()) return;
    onSubmit(alert, mode, {
      edited_text: mode === "EDIT" ? plan.trim() : null,
      reason: mode === "REJECT" ? reason.trim() : null,
    });
  };

  const trigger = (value, label, Icon, className = "") => (
    <button
      type="button"
      className={className}
      ref={(node) => (triggers.current[value] = node)}
      aria-label={`${label}: ${alert.title}, ${alert.ward}`}
      onClick={() => setMode(value)}
    >
      <Icon size={16} aria-hidden="true" /> {label}
    </button>
  );

  return (
    <article className={`aq-card aq-${alert.severity}`} aria-labelledby={`title-${alert.id}`}>
      <div className="aq-top">
        <div>
          <h3 id={`title-${alert.id}`}>{alert.title}</h3>
          <p className="aq-muted">{alert.ward} ({alert.id})</p>
        </div>
        <span className="aq-badge">{alert.severity}</span>
      </div>

      <dl className="aq-metrics">
        <div>
          <dt>ML confidence (mock)</dt>
          <dd className="aq-big">{alert.confidence}%</dd>
        </div>
        <div>
          <dt>False alarm risk</dt>
          <dd className={`aq-risk aq-risk-${alert.falseAlarm}`}>
            {alert.falseAlarm === "High" && <TriangleAlert size={14} aria-hidden="true" />}
            {alert.falseAlarm}
          </dd>
        </div>
        <div>
          <dt>Status</dt>
          <dd>Pending review</dd>
        </div>
      </dl>

      {mode !== "EDIT" && (
        <ol className="aq-steps">
          {alert.steps.map((step) => <li key={step}>{step}</li>)}
        </ol>
      )}

      {mode === null ? (
        <div className="aq-actions">
          {trigger("APPROVE", "Approve & Broadcast", Check, "aq-primary")}
          {trigger("EDIT", "Edit & Approve", Pencil)}
          {trigger("REJECT", "Reject", X, "aq-danger")}
        </div>
      ) : (
        <form
          className="aq-panel"
          onSubmit={submit}
          onKeyDown={(e) => e.key === "Escape" && cancel()}
        >
          {mode === "APPROVE" && (
            <p>
              <strong>Approve this action plan?</strong> This prototype records your decision
              only. No message will be broadcast.
            </p>
          )}
          {mode === "EDIT" && (
            <label>
              Action plan for {alert.id}
              <textarea autoFocus rows={6} value={plan} onChange={(e) => setPlan(e.target.value)} />
            </label>
          )}
          {mode === "REJECT" && (
            <label>
              Reason for rejection (required)
              <input autoFocus type="text" value={reason} onChange={(e) => setReason(e.target.value)} />
            </label>
          )}
          <div className="aq-actions">
            <button
              type="submit"
              className={mode === "REJECT" ? "aq-danger" : "aq-primary"}
              disabled={(mode === "EDIT" && !plan.trim()) || (mode === "REJECT" && !reason.trim())}
            >
              {mode === "APPROVE" && "Confirm approval"}
              {mode === "EDIT" && "Save & Approve"}
              {mode === "REJECT" && "Confirm rejection"}
            </button>
            <button type="button" autoFocus={mode === "APPROVE"} onClick={cancel}>Cancel</button>
          </div>
        </form>
      )}
    </article>
  );
}

const css = `
.aq { color:#14312b; background:#eef3f1; font-family:"IBM Plex Sans",system-ui,sans-serif; padding:20px; border-radius:10px; }
.aq * { box-sizing:border-box; }
.aq h2, .aq h3, .aq p, .aq dl, .aq dd { margin:0; }
.aq-head { background:#0f3d34; color:#fff; padding:18px 20px; border-radius:8px; display:flex; justify-content:space-between; flex-wrap:wrap; gap:10px; align-items:center; }
.aq-head h2 { display:flex; gap:10px; align-items:center; font-size:20px; }
.aq-notice { display:flex; gap:8px; margin:12px 0 20px; padding:10px 14px; background:#fff6df; border:1px solid #d9a21b; border-radius:8px; font-size:14px; }
.aq-notice svg { flex-shrink:0; }
.aq-section { display:flex; align-items:center; gap:8px; font-size:17px; margin:0 0 12px !important; }
.aq-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(330px,100%),1fr)); gap:16px; align-items:start; margin-bottom:28px; }
.aq-card, .aq-done { background:#fff; border:1px solid #d5e0dc; border-radius:10px; padding:18px; }
.aq-card { border-top:5px solid var(--sev); }
.aq-Critical { --sev:#c62828; --sev-text:#fff; }
.aq-High { --sev:#e8710a; --sev-text:#1b1b1b; }
.aq-Moderate { --sev:#f5c518; --sev-text:#1b1b1b; }
.aq-top { display:flex; justify-content:space-between; gap:12px; align-items:flex-start; }
.aq-muted { color:#526862; font-size:13px; margin-top:4px !important; }
.aq-badge { background:var(--sev); color:var(--sev-text); font-weight:700; font-size:12px; padding:4px 10px; border-radius:4px; }
.aq-metrics { display:flex; flex-wrap:wrap; gap:24px; padding:14px 0; margin:14px 0 !important; border-block:1px solid #d5e0dc; }
.aq-metrics dt { font-size:12px; color:#526862; margin-bottom:4px; }
.aq-big { font-size:26px; font-weight:700; }
.aq-risk { display:inline-flex; align-items:center; gap:5px; font-weight:700; padding:3px 9px; border-radius:4px; }
.aq-risk-Low { background:#dff1e5; color:#175c39; }
.aq-risk-Medium { background:#fff0c2; color:#6b4e00; }
.aq-risk-High { background:#fde0dc; color:#9b1c15; }
.aq-steps { padding-left:20px; line-height:1.6; font-size:14px; }
.aq-actions { display:flex; flex-wrap:wrap; gap:8px; margin-top:14px; }
.aq button { display:inline-flex; align-items:center; justify-content:center; gap:6px; font:inherit; font-size:14px; padding:9px 13px; border:1px solid #b9cbc5; border-radius:6px; background:#fff; color:#14312b; cursor:pointer; }
.aq button.aq-primary { background:#0f3d34; border-color:#0f3d34; color:#fff; }
.aq button.aq-danger { color:#9b1c15; border-color:#d9928c; }
.aq button:disabled { opacity:.45; cursor:not-allowed; }
.aq :focus-visible { outline:3px solid #e9a23b; outline-offset:2px; }
.aq-panel { margin-top:14px; padding:14px; background:#f3f7f6; border-radius:8px; font-size:14px; line-height:1.5; }
.aq-panel label { display:block; font-weight:600; }
.aq-panel textarea, .aq-panel input { display:block; width:100%; margin-top:6px; padding:9px; font:inherit; font-weight:400; border:1px solid #9db3ac; border-radius:6px; }
.aq-done { border-left:5px solid #1d7a4f; margin-bottom:10px; font-size:14px; line-height:1.5; overflow-wrap:anywhere; }
.aq-done.aq-rejected { border-left-color:#9b1c15; }
.aq-done pre { font:inherit; white-space:pre-wrap; margin:8px 0 0; }
@media (max-width:520px) { .aq { padding:12px; } .aq-actions button { width:100%; } }
`;

export default function ApprovalQueue({ onDecision, coordinatorName = "Demo Coordinator" }) {
  const [pending, setPending] = useState(MOCK_ALERTS);
  const [records, setRecords] = useState([]);
  const [announcement, setAnnouncement] = useState("");
  const pendingHeading = useRef(null);

  const handleSubmit = (alert, action, details) => {
    const decision = {
      thread_id: alert.threadId,
      action,
      edited_text: details.edited_text,
      coordinator_name: coordinatorName.trim() || "Demo Coordinator",
      reason: details.reason,
      alert_title: alert.title,
      ward: alert.ward,
    };

    setPending((items) => items.filter((item) => item.id !== alert.id));
    setRecords((items) => [
      { ...decision, id: alert.id, time: new Date().toLocaleString() },
      ...items,
    ]);
    setAnnouncement(`${alert.id} ${OUTCOME[action]}. No message was broadcast.`);
    pendingHeading.current?.focus();
    onDecision?.(decision);
  };

  return (
    <section className="aq" aria-labelledby="aq-title">
      <style>{css}</style>

      <header className="aq-head">
        <h2 id="aq-title"><ShieldAlert size={22} aria-hidden="true" /> Approval Queue</h2>
        <span>{pending.length} pending, {records.length} completed</span>
      </header>

      <p className="aq-notice">
        <TriangleAlert size={18} aria-hidden="true" />
        <span>
          <strong>Illustrative mock data.</strong> These are not real alerts or live model outputs.
          Nothing is broadcast, automatically or after approval.
        </span>
      </p>

      <p role="status" className="aq-muted">{announcement}</p>

      <h3 className="aq-section" ref={pendingHeading} tabIndex={-1}>Pending human review</h3>
      <div className="aq-grid">
        {pending.length === 0 && <p>No alerts are waiting. Review the decisions below.</p>}
        {pending.map((alert) => (
          <AlertCard key={alert.id} alert={alert} onSubmit={handleSubmit} />
        ))}
      </div>

      <h3 className="aq-section">
        <ClipboardCheck size={18} aria-hidden="true" /> Completed decisions (audit trail)
      </h3>
      {records.length === 0 && <p className="aq-muted">No decisions recorded yet.</p>}
      {records.map((record) => (
        <div key={record.id} className={`aq-done ${record.action === "REJECT" ? "aq-rejected" : ""}`}>
          <strong>{record.coordinator_name} {OUTCOME[record.action]} {record.id}</strong>
          <div>{record.alert_title}, {record.ward}</div>
          <div className="aq-muted">{record.time}. Recorded in this prototype only.</div>
          {record.reason && <div>Reason: {record.reason}</div>}
          {record.edited_text && <pre>{record.edited_text}</pre>}
        </div>
      ))}
    </section>
  );
}
