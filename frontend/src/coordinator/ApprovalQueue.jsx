import React, { useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Bot,
  Check,
  Edit3,
  PauseCircle,
  ShieldCheck,
  X,
} from 'lucide-react';

export default function ApprovalQueue({ pendingApprovals, onDecide, busyThreadId }) {
  const [editingId, setEditingId] = useState(null);
  const [editedSteps, setEditedSteps] = useState([]);
  const [reasons, setReasons] = useState({});
  const [coordinatorName, setCoordinatorName] = useState('Krish (Ward Coordinator)');

  const startEdit = (item) => {
    setEditingId(item.thread_id);
    setEditedSteps([...(item.resident_steps || [])]);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditedSteps([]);
  };

  const handleAction = async (item, action) => {
    const reason =
      reasons[item.thread_id] ||
      (action === 'REJECT'
        ? item.is_false_alarm_risk
          ? 'Rejected: Single-sensor false alarm spike detected by ML'
          : 'Rejected after coordinator field check'
        : action === 'EDIT'
        ? 'Edited resident instructions & approved for broadcast'
        : 'Verified hyperlocal risk and approved broadcast');

    await onDecide({
      thread_id: item.thread_id,
      action,
      edited_resident_steps: action === 'EDIT' ? editedSteps.filter((s) => s.trim()) : null,
      coordinator_name: coordinatorName.trim() || 'Ward Coordinator',
      reason,
    });

    if (editingId === item.thread_id) {
      cancelEdit();
    }
  };

  return (
    <section className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-4 shadow-sm sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-rose-200 bg-rose-50 text-rose-600">
            <PauseCircle className="h-5 w-5" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-slate-900">Approval queue</h2>
              <span className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700">
                {pendingApprovals.length} pending
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              Emergency messages stay on hold until a coordinator approves them.
            </p>
          </div>
        </div>

        <input
          type="text"
          aria-label="Coordinator Name"
          value={coordinatorName}
          onChange={(e) => setCoordinatorName(e.target.value)}
          placeholder="Coordinator Name"
          className="min-h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-900 outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white sm:w-64"
        />
      </div>

      {pendingApprovals.length === 0 ? (
        <div className="flex items-center gap-4 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-5 sm:p-6">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-emerald-200 bg-emerald-50 text-emerald-700">
            <ShieldCheck className="h-6 w-6" />
          </span>
          <div>
            <p className="text-sm font-bold text-slate-900">No decisions needed right now</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Use the scenario controls above to preview an emergency. Nothing is sent to residents until it is approved.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {pendingApprovals.map((item) => {
            const confidencePct = Math.round((item.ml_confidence || 0) * 100);
            const isEditing = editingId === item.thread_id;
            const isBusy = busyThreadId === item.thread_id;

            return (
              <div
                key={item.thread_id}
                className={`overflow-hidden rounded-2xl border p-4 sm:p-5 transition ${
                  item.is_false_alarm_risk
                    ? 'border-amber-300 bg-amber-50/40'
                    : 'border-rose-200 bg-slate-50/50'
                }`}
              >
                {/* Header Row */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg border border-slate-200 bg-white px-2 py-1 font-mono text-[10px] text-slate-600">
                        {item.thread_id}
                      </span>
                      <span className="text-xs font-bold uppercase tracking-wider text-blue-700">
                        {item.ward}
                      </span>
                    </div>
                    <h3 className="mt-2 text-xl font-extrabold text-slate-900">{item.hazard_type}</h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {item.is_false_alarm_risk && (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-100 px-3 py-1.5 text-[11px] font-extrabold text-amber-900 shadow-2xs">
                        <AlertOctagon className="h-3.5 w-3.5" />
                        FALSE-ALARM WARNING
                      </span>
                    )}
                    <div className="min-w-[130px] rounded-xl border border-slate-200 bg-white px-3 py-1.5">
                      <div className="flex items-center justify-between text-[10px] font-bold text-slate-500">
                        <span>ML Confidence</span>
                        <span className={`tabular-nums ${confidencePct < 60 ? 'text-amber-700' : 'text-emerald-700'}`}>
                          {confidencePct}%
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full ${confidencePct < 60 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                          style={{ width: `${confidencePct}%` }}
                        />
                      </div>
                    </div>
                    <div className="min-w-[115px] rounded-xl border border-slate-200 bg-white px-3 py-1.5">
                      <div className="flex items-center justify-between text-[10px] font-bold text-slate-500">
                        <span>Risk Index</span>
                        <span className="tabular-nums text-rose-600">{item.risk_score ?? '--'}/100</span>
                      </div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-amber-400 to-rose-500"
                          style={{ width: `${Math.min(100, Math.max(0, Number(item.risk_score) || 0))}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* False-Alarm Diagnostic Note */}
                {item.is_false_alarm_risk && (
                  <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-sm leading-relaxed text-amber-950">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                    <div>
                      <strong>Sensor consistency warning:</strong>{' '}
                      {item.false_alarm_reason ||
                        item.raw_metrics?.anomaly_reason ||
                        'Single-sensor spike conflicts with neighboring humidity/station readings. Recommend Rejecting.'}
                    </div>
                  </div>
                )}

                {/* LangGraph Agent Reasoning Trace (Connected Stepper) */}
                <div className="mt-4 rounded-2xl border border-blue-200 bg-blue-50/70 p-4">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.18em] text-blue-700">
                      <Bot className="h-3.5 w-3.5" />
                      LangGraph Agent Decision Trace
                    </span>
                    <span className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[10px] font-bold text-rose-700">
                      Paused at Human Gate
                    </span>
                  </div>
                  <ol className="relative space-y-2.5 pl-6 text-xs leading-relaxed text-slate-700">
                    <span aria-hidden="true" className="absolute bottom-2 left-2.5 top-2 w-px bg-blue-200" />
                    {(item.agent_trace?.length
                      ? item.agent_trace
                      : [
                          `Assessed ${item.ward}: ${item.hazard_type} (Risk ${item.risk_score ?? '--'}/100, ML confidence ${confidencePct}%).`,
                          item.is_false_alarm_risk
                            ? 'Anomaly check flagged sensor contradiction -> recommending human rejection.'
                            : 'Multi-sensor consistency verified -> drafted <=3-step EN/HI/MR playbooks.',
                          'Routing gate triggered interrupt_before=["broadcast_node"] -> paused for coordinator.',
                        ]
                    ).map((step, idx, arr) => {
                      const isLast = idx === arr.length - 1;
                      return (
                        <li key={idx} className="relative">
                          <span
                            className={`absolute -left-6 top-0.5 flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-black ring-2 ring-white ${
                              isLast
                                ? 'bg-[#FF3B30] text-white'
                                : idx === 1 && item.is_false_alarm_risk
                                ? 'bg-amber-400 text-slate-950'
                                : 'bg-blue-600 text-white'
                            }`}
                          >
                            {idx + 1}
                          </span>
                          <span>{step}</span>
                        </li>
                      );
                    })}
                  </ol>
                </div>

                {/* Drafted 3-Step Plans */}
                <div className="mt-5 grid grid-cols-1 gap-3 lg:grid-cols-3">
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <div className="mb-3 text-[10px] font-extrabold uppercase tracking-[0.16em] text-emerald-700">
                      Resident actions
                    </div>
                    {isEditing ? (
                      <div className="space-y-2">
                        {editedSteps.map((step, i) => (
                          <textarea
                            key={i}
                            rows={2}
                            value={step}
                            onChange={(e) => {
                              const next = [...editedSteps];
                              next[i] = e.target.value;
                              setEditedSteps(next);
                            }}
                            className="w-full rounded-xl border border-blue-300 bg-white p-3 text-sm leading-relaxed text-slate-900 outline-none focus:border-blue-500"
                          />
                        ))}
                      </div>
                    ) : (
                      <ol className="list-decimal space-y-2 pl-4 text-sm leading-relaxed text-slate-700 marker:font-bold marker:text-emerald-700">
                        {(item.resident_steps || []).map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ol>
                    )}
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <div className="mb-3 text-[10px] font-extrabold uppercase tracking-[0.16em] text-amber-700">
                      Commuter actions
                    </div>
                    <ol className="list-decimal space-y-2 pl-4 text-sm leading-relaxed text-slate-700 marker:font-bold marker:text-amber-700">
                      {(item.commuter_steps || []).map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ol>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <div className="mb-3 text-[10px] font-extrabold uppercase tracking-[0.16em] text-sky-700">
                      Coordinator actions
                    </div>
                    <ol className="list-decimal space-y-2 pl-4 text-sm leading-relaxed text-slate-700 marker:font-bold marker:text-sky-700">
                      {(item.coordinator_steps || []).map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ol>
                    {item.hindi_summary && (
                      <div className="mt-4 border-t border-slate-200 pt-3 text-xs leading-relaxed text-slate-600">
                        <strong className="text-slate-900">हिंदी:</strong> {item.hindi_summary}
                      </div>
                    )}
                  </div>
                </div>

                {/* Decision Reason + Action Buttons */}
                <div className="mt-5 flex flex-col gap-3 border-t border-slate-200 pt-4 xl:flex-row xl:items-center xl:justify-between">
                  <input
                    type="text"
                    value={reasons[item.thread_id] || ''}
                    onChange={(e) =>
                      setReasons((prev) => ({ ...prev, [item.thread_id]: e.target.value }))
                    }
                    placeholder="Optional audit note / rejection reason..."
                    className="min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-blue-500 focus:bg-white xl:max-w-sm"
                  />

                  <div className="flex flex-wrap items-center gap-2">
                    {isEditing ? (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleAction(item, 'EDIT')}
                          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-wait disabled:opacity-55"
                        >
                          <Check className="h-4 w-4" />
                          Save Edit &amp; Broadcast
                        </button>
                        <button
                          type="button"
                          onClick={cancelEdit}
                          className="min-h-11 rounded-full border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleAction(item, 'APPROVE')}
                          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-wait disabled:opacity-55"
                        >
                          <Check className="h-4 w-4" />
                          Approve &amp; Broadcast
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => startEdit(item)}
                          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-sky-200 bg-sky-50 px-4 py-2.5 text-sm font-bold text-sky-800 transition hover:bg-sky-100 disabled:cursor-wait disabled:opacity-55"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit &amp; Approve
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleAction(item, 'REJECT')}
                          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-bold text-rose-700 transition hover:bg-rose-100 disabled:cursor-wait disabled:opacity-55"
                        >
                          <X className="h-4 w-4" />
                          Reject (False Alarm)
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
