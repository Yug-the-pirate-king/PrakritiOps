// frontend/src/coordinator/AuditLog.jsx
// Prototype view: records are read from props or mock data and are not stored permanently.
// When passing ApprovalQueue's onDecision payload, add `id` and `time` in the parent.
// Without them, the thread ID is shown and the time reads "Not recorded".
import { Fragment, useState } from "react";
import { ScrollText, Search, ChevronDown, ChevronUp, TriangleAlert } from "lucide-react";

// Illustrative mock records only.
const MOCK_ENTRIES = [
  {
    id: "AL-1987", alert_title: "Flash Flood", ward: "Ward 12, Riverside", action: "APPROVE",
    coordinator_name: "Demo Coordinator", time: "2026-12-20T16:42:00+05:30",
    reason: "River gauge reading matched two ground reports.", edited_text: null,
  },
  {
    id: "AL-1986", alert_title: "Heavy Rain", ward: "Ward 7, Hillview", action: "EDIT",
    coordinator_name: "A. Sharma", time: "2026-12-20T14:10:00+05:30",
    reason: "Added a safer route for residents.",
    edited_text: "1. Restrict heavy vehicles on Hillview Road.\n2. Request a slope inspection.\n3. Direct residents to the eastern access road.",
  },
  {
    id: "AL-1984", alert_title: "Waterlogging", ward: "Ward 3, Market Yard", action: "REJECT",
    coordinator_name: "R. Patil", time: "2026-12-19T18:25:00+05:30",
    reason: "Field team found the drains clear and no standing water.", edited_text: null,
  },
  {
    id: "AL-1979", alert_title: "Drought Risk", ward: "Jalgaon", action: "EDIT",
    coordinator_name: "S. Deshmukh", time: "2026-12-18T11:05:00+05:30",
    reason: "Prioritised drinking water supply.",
    edited_text: "1. Verify village water storage levels.\n2. Prepare a tanker schedule.\n3. Share conservation guidance with ward officers.",
  },
  {
    id: "AL-1975", alert_title: "Flash Flood", ward: "Ward 9, Lake Road", action: "APPROVE",
    coordinator_name: "A. Sharma", time: "2026-12-17T09:30:00+05:30",
    reason: null, edited_text: null,
  },
];

const DECISIONS = {
  APPROVE: "Approved",
  EDIT: "Edited",
  REJECT: "Rejected",
};

// Only ISO timestamps are reformatted. Other strings (such as locale-formatted
// times) are shown unchanged, because re-parsing them can swap day and month.
const formatTime = (value) => {
  if (!value) return "Not recorded";
  if (typeof value === "string" && !/^\d{4}-\d{2}-\d{2}T/.test(value)) return value;
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "medium" });
};

const css = `
.al { color:#14312b; background:#eef3f1; font-family:"IBM Plex Sans",system-ui,sans-serif; padding:20px; border-radius:10px; }
.al * { box-sizing:border-box; }
.al h2, .al p { margin:0; }
.al-head { background:#0f3d34; color:#fff; padding:18px 20px; border-radius:8px; }
.al-head h2 { display:flex; align-items:center; gap:10px; font-size:20px; }
.al-notice { display:flex; gap:8px; margin:12px 0 !important; padding:10px 14px; background:#fff6df; border:1px solid #d9a21b; border-radius:8px; font-size:14px; }
.al-notice svg { flex-shrink:0; }
.al-tools { display:flex; flex-wrap:wrap; gap:12px; align-items:center; justify-content:space-between; margin-bottom:12px; }
.al-search { flex:1 1 260px; display:flex; align-items:center; gap:8px; background:#fff; border:1px solid #9db3ac; border-radius:6px; padding:0 10px; }
.al-search input { flex:1; min-width:0; border:0; background:none; color:inherit; font:inherit; padding:10px 0; outline:0; }
.al-search:focus-within { outline:3px solid #e9a23b; }
.al-filters { display:flex; flex-wrap:wrap; gap:6px; }
.al button { font:inherit; font-size:14px; display:inline-flex; align-items:center; gap:5px; padding:8px 12px; border:1px solid #b9cbc5; border-radius:6px; background:#fff; color:#14312b; cursor:pointer; white-space:nowrap; }
.al button[aria-pressed="true"] { background:#0f3d34; border-color:#0f3d34; color:#fff; }
.al button:focus-visible, .al-scroll:focus-visible { outline:3px solid #e9a23b; outline-offset:2px; }
.al-count { font-size:14px; color:#526862; margin-bottom:8px !important; }
.al-scroll { overflow-x:auto; background:#fff; border:1px solid #d5e0dc; border-radius:10px; }
.al table { width:100%; min-width:820px; border-collapse:collapse; font-size:14px; text-align:left; }
.al th, .al td { padding:12px 14px; border-bottom:1px solid #d5e0dc; text-align:left; vertical-align:middle; }
.al th { background:#f3f7f6; font-weight:600; }
.al-badge { display:inline-block; padding:3px 9px; border-radius:4px; font-size:12px; font-weight:700; }
.al-APPROVE { background:#dff1e5; color:#175c39; }
.al-EDIT { background:#deebfb; color:#174c91; }
.al-REJECT { background:#fde0dc; color:#9b1c15; }
.al-details td { background:#f7faf9; line-height:1.6; }
.al-details div { position:sticky; left:14px; max-width:min(70ch, calc(100vw - 80px)); overflow-wrap:anywhere; }
.al-details pre { font:inherit; white-space:pre-wrap; margin:2px 0 10px; }
.al-empty { padding:36px 20px; text-align:center; }
.al-empty button { margin-top:12px; }
@media (max-width:520px) { .al { padding:12px; } }
`;

export default function AuditLog({ entries, title = "Audit Trail" }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [openKey, setOpenKey] = useState(null);

  // An empty supplied array is respected, so mock data appears only without the prop.
  const isMock = !Array.isArray(entries);
  const source = isMock ? MOCK_ENTRIES : entries;

  const rows = source.map((entry, index) => {
    const id = entry.id || entry.thread_id || "Unknown";
    const time = entry.time || entry.timestamp;
    // Counting from the end keeps keys stable when new records are prepended.
    return { ...entry, id, time, key: `${id}-${time}-${source.length - index}` };
  });

  const needle = query.trim().toLowerCase();
  const visible = rows.filter(
    (row) =>
      (filter === "ALL" || row.action === filter) &&
      [row.id, row.alert_title, row.ward, row.coordinator_name].some((value) =>
        String(value ?? "").toLowerCase().includes(needle)
      )
  );

  const clear = () => {
    setQuery("");
    setFilter("ALL");
  };

  return (
    <section className="al" aria-labelledby="al-title">
      <style>{css}</style>

      <header className="al-head">
        <h2 id="al-title"><ScrollText size={22} aria-hidden="true" /> {title}</h2>
      </header>

      <p className="al-notice">
        <TriangleAlert size={18} aria-hidden="true" />
        <span>
          <strong>{isMock ? "Illustrative mock data." : "Prototype records."}</strong>{" "}
          This view does not permanently store records and does not confirm that any message was sent.
        </span>
      </p>

      <div className="al-tools">
        <label className="al-search">
          <Search size={17} aria-hidden="true" />
          <input
            type="search"
            aria-label="Search by alert ID, hazard, ward or coordinator"
            placeholder="Search ID, hazard, ward or coordinator"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <div className="al-filters" role="group" aria-label="Filter by decision">
          {[["ALL", "All"], ...Object.entries(DECISIONS)].map(([value, label]) => (
            <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}>
              {label}
            </button>
          ))}
        </div>
      </div>

      <p className="al-count" role="status">
        Showing {visible.length} of {rows.length} records
      </p>

      <div className="al-scroll" role="region" aria-label="Audit records" tabIndex={0}>
        {visible.length === 0 ? (
          <div className="al-empty">
            <p>
              {rows.length === 0
                ? "No decisions recorded yet. They will appear here after a coordinator reviews an alert."
                : "No records match your search or filter."}
            </p>
            {rows.length > 0 && <button type="button" onClick={clear}>Clear search and filter</button>}
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                {["Alert ID", "Hazard / Incident", "Ward", "Decision", "Coordinator", "Timestamp", "Details"].map(
                  (heading) => <th key={heading} scope="col">{heading}</th>
                )}
              </tr>
            </thead>
            <tbody>
              {visible.map((row, index) => {
                const open = openKey === row.key;
                const detailsId = `al-details-${index}`;
                const Chevron = open ? ChevronUp : ChevronDown;
                return (
                  <Fragment key={row.key}>
                    <tr>
                      <td><strong>{row.id}</strong></td>
                      <td>{row.alert_title || "Not recorded"}</td>
                      <td>{row.ward || "Not recorded"}</td>
                      <td>
                        <span className={`al-badge al-${row.action}`}>
                          {DECISIONS[row.action] || row.action || "Unknown"}
                        </span>
                      </td>
                      <td>{row.coordinator_name || "Not recorded"}</td>
                      <td>{formatTime(row.time)}</td>
                      <td>
                        <button
                          type="button"
                          aria-expanded={open}
                          aria-controls={open ? detailsId : undefined}
                          aria-label={`${open ? "Hide" : "View"} details for ${row.id}`}
                          onClick={() => setOpenKey(open ? null : row.key)}
                        >
                          {open ? "Hide Details" : "View Details"}
                          <Chevron size={15} aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                    {open && (
                      <tr className="al-details" id={detailsId}>
                        <td colSpan={7}>
                          <div>
                            {row.reason && <p><strong>Decision reason:</strong> {row.reason}</p>}
                            {row.edited_text && (
                              <>
                                <strong>Edited action plan:</strong>
                                <pre>{row.edited_text}</pre>
                              </>
                            )}
                            <p><strong>Full timestamp:</strong> {formatTime(row.time)}</p>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
