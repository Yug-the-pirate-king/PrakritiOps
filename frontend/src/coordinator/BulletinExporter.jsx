// frontend/src/coordinator/BulletinExporter.jsx
// Prototype only: copies bulletin text. It never sends or broadcasts anything.
// Integration note: ApprovalQueue's APPROVE payload has no `steps` or `edited_text`.
// Pass the alert's `steps` (plus `id` and `time`) from the parent when building `bulletins`.
import { useRef, useState } from "react";
import { MessageSquareText, Copy, Check, TriangleAlert, Inbox } from "lucide-react";

// Illustrative mock data, used only when the `bulletins` prop is not supplied.
const MOCK_BULLETINS = [
  {
    id: "AL-2041",
    alert_title: "Flash Flood Warning",
    ward: "Ward 12",
    action: "APPROVE",
    edited_text: "",
    steps: [
      "Move away from low-lying roads.",
      "Avoid walking or driving through floodwater.",
      "Follow official emergency instructions.",
    ],
    time: "2026-12-21 10:30",
    coordinator_name: "Demo Coordinator",
  },
  {
    id: "AL-2040",
    alert_title: "Slope Instability Advisory",
    ward: "Ward 7",
    action: "EDIT",
    edited_text:
      "1. Avoid the Hillview slope road.\n2. Use the eastern access route.\n3. Report new cracks to ward officials.",
    steps: [],
    time: "2026-12-21 09:45",
    coordinator_name: "Demo Coordinator",
  },
];

const EXPORTABLE = ["APPROVE", "EDIT"];
const idOf = (item) => item.id || item.thread_id;

const instructionsFrom = (item) => {
  const edited = String(item.edited_text ?? "").trim();
  if (edited) return edited;
  return (Array.isArray(item.steps) ? item.steps : [])
    .map((step) => String(step ?? "").trim())
    .filter(Boolean)
    .map((step, i) => `${i + 1}. ${step}`)
    .join("\n");
};

const buildMessage = (item, instructions, isMock) =>
  [
    "*PrakritiOps Alert (prototype)*",
    isMock ? "_DEMO ONLY: mock data, not a real alert._" : null,
    "",
    `*${item.alert_title || "Untitled alert"}*`,
    `Area: ${item.ward || "Not specified"}`,
    "",
    "*Action instructions:*",
    instructions,
    "",
    `Coordinator: ${item.coordinator_name || "Not recorded"}`,
    item.time ? `Time: ${item.time}` : null,
    idOf(item) ? `Ref: ${idOf(item)}` : null,
  ]
    .filter((line) => line !== null)
    .join("\n");

function MessageEditor({ initialText }) {
  const [text, setText] = useState(initialText);
  const [status, setStatus] = useState(null); // null | "copied" | "failed"
  const area = useRef(null);

  const fallbackCopy = () => {
    area.current.focus();
    area.current.select();
    try {
      return document.execCommand("copy");
    } catch {
      return false;
    }
  };

  const copy = async () => {
    setStatus(null);
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(text);
      setStatus("copied");
    } catch {
      setStatus(fallbackCopy() ? "copied" : "failed");
    }
  };

  return (
    <>
      <label className="be-label" htmlFor="be-message">WhatsApp message (editable)</label>
      <textarea
        id="be-message"
        ref={area}
        rows={15}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setStatus(null);
        }}
      />
      <p className="be-muted">
        Edits made here are not saved to the audit log or re-approved.
      </p>
      <div className="be-actions">
        <button type="button" className="be-primary" onClick={copy} disabled={!text.trim()}>
          {status === "copied" ? <Check size={17} aria-hidden="true" /> : <Copy size={17} aria-hidden="true" />}
          Copy WhatsApp Message
        </button>
        <span role="status" className={status ? `be-${status}` : undefined}>
          {status === "copied" && "Copied to clipboard. Nothing has been sent."}
          {status === "failed" && "Copy failed. Select the message and copy it manually."}
        </span>
      </div>
    </>
  );
}

const css = `
.be { color:#14312b; background:#eef3f1; font-family:"IBM Plex Sans",system-ui,sans-serif; padding:20px; border-radius:10px; }
.be * { box-sizing:border-box; }
.be h2, .be p { margin:0; }
.be-head { background:#0f3d34; color:#fff; padding:18px 20px; border-radius:8px; }
.be-head h2 { display:flex; align-items:center; gap:10px; font-size:20px; }
.be-notice { display:flex; gap:8px; margin:12px 0 !important; padding:10px 14px; background:#fff6df; border:1px solid #d9a21b; border-radius:8px; font-size:14px; line-height:1.45; }
.be-notice svg { flex-shrink:0; }
.be-card { background:#fff; border:1px solid #d5e0dc; border-radius:10px; padding:18px; }
.be-label { display:block; font-weight:600; font-size:14px; margin:0 0 6px; }
.be select, .be textarea { width:100%; font:inherit; font-size:14px; color:inherit; background:#fff; border:1px solid #9db3ac; border-radius:6px; padding:10px; margin-bottom:16px; }
.be textarea { line-height:1.55; resize:vertical; margin-bottom:6px; }
.be-muted { font-size:13px; color:#526862; }
.be-actions { display:flex; flex-wrap:wrap; align-items:center; gap:12px; margin-top:14px; font-size:14px; }
.be button { display:inline-flex; align-items:center; gap:7px; font:inherit; padding:10px 16px; border:1px solid #0f3d34; border-radius:6px; cursor:pointer; }
.be button.be-primary { background:#0f3d34; color:#fff; }
.be button:disabled { opacity:.45; cursor:not-allowed; }
.be :focus-visible { outline:3px solid #e9a23b; outline-offset:2px; }
.be-copied { color:#175c39; font-weight:600; }
.be-failed { color:#9b1c15; font-weight:600; }
.be-warning { color:#9b1c15; background:#fde0dc; border-radius:6px; padding:10px 12px; font-size:14px; margin-bottom:14px !important; }
.be-empty { text-align:center; padding:40px 18px; }
@media (max-width:520px) { .be { padding:12px; } .be-actions button { width:100%; justify-content:center; } }
`;

export default function BulletinExporter({ bulletins }) {
  const [selectedKey, setSelectedKey] = useState("");
  const [drafts, setDrafts] = useState({});

  const isMock = bulletins === undefined;
  const source = isMock ? MOCK_BULLETINS : Array.isArray(bulletins) ? bulletins : [];

  // Any rejection for an ID blocks every record with that ID.
  const rejected = new Set(source.filter((b) => b?.action === "REJECT").map(idOf));
  const options = source
    .filter((b) => b && EXPORTABLE.includes(b.action) && !rejected.has(idOf(b)))
    .map((b, i) => ({ ...b, key: `${idOf(b) || i}-${b.time || ""}-${b.action}` }));

  const selected = options.find((b) => b.key === selectedKey) || options[0];
  const approvedText = selected ? instructionsFrom(selected) : "";
  const instructions = approvedText || (selected && drafts[selected.key]?.trim()) || "";
  const message = selected && instructions ? buildMessage(selected, instructions, isMock) : "";

  return (
    <section className="be" aria-labelledby="be-title">
      <style>{css}</style>

      <header className="be-head">
        <h2 id="be-title"><MessageSquareText size={22} aria-hidden="true" /> Bulletin Exporter</h2>
      </header>

      <p className="be-notice">
        <TriangleAlert size={18} aria-hidden="true" />
        <span>
          <strong>{isMock ? "Illustrative mock data." : "Prototype."}</strong> This tool only copies
          a bulletin. It does not send WhatsApp messages or verify alerts.
        </span>
      </p>

      <div className="be-card">
        {!selected ? (
          <div className="be-empty">
            <Inbox size={28} aria-hidden="true" />
            <p><strong>No approved bulletins to export</strong></p>
            <p className="be-muted">Approve or edit an alert in the Approval Queue first.</p>
          </div>
        ) : (
          <>
            <label className="be-label" htmlFor="be-select">Approved alert</label>
            <select id="be-select" value={selected.key} onChange={(e) => setSelectedKey(e.target.value)}>
              {options.map((b) => (
                <option key={b.key} value={b.key}>
                  {[idOf(b), b.alert_title, b.ward].filter(Boolean).join(", ")}
                </option>
              ))}
            </select>

            {!approvedText && (
              <>
                <p className="be-warning" role="alert">
                  This alert has no action instructions. Add them below before copying. Text added
                  here has not been through approval.
                </p>
                <label className="be-label" htmlFor="be-instructions">Action instructions</label>
                <textarea
                  id="be-instructions"
                  rows={4}
                  value={drafts[selected.key] || ""}
                  onChange={(e) => setDrafts({ ...drafts, [selected.key]: e.target.value })}
                />
              </>
            )}

            {/* The key resets the editor when the selected bulletin or its content changes. */}
            {message && <MessageEditor key={`${selected.key}\n${message}`} initialText={message} />}
          </>
        )}
      </div>
    </section>
  );
}
