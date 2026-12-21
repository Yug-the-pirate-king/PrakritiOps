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
    <section className="overflow-hidden rounded-3xl border border-white/[0.08] bg-[#0b1722]/90 p-4 shadow-[0_20px_60px_rgba(0,0,0,.18)] sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-rose-300/[0.1] text-rose-200">
            <PauseCircle className="h-5 w-5" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-white">Approval queue</h2>
              <span className="rounded-full border border-rose-200/15 bg-rose-200/[0.08] px-2.5 py-1 text-[11px] font-bold text-rose-100">
                {pendingApprovals.length} pending
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-400">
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
          className="min-h-10 w-full rounded-xl border border-white/10 bg-[#07111c] px-3 text-sm font-semibold text-slate-200 outline-none transition placeholder:font-normal placeholder:text-slate-500 focus:border-emerald-200/50 sm:w-64"
        />
      </div>

      {pendingApprovals.length === 0 ? (
        <div className="flex items-center gap-4 rounded-2xl border border-dashed border-white/10 bg-[#07111c]/75 p-5 sm:p-6">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-300/[0.09] text-emerald-200">
            <ShieldCheck className="h-6 w-6" />
          </span>
          <div>
            <p className="text-sm font-bold text-slate-100">No decisions needed right now</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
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
                    ? 'border-amber-300/25 bg-amber-300/[0.035]'
                    : 'border-rose-300/20 bg-[#07111c]/75'
                }`}
              >
                {/* Header Row */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg border border-white/[0.07] bg-white/[0.04] px-2 py-1 font-mono text-[10px] text-slate-400">
                        {item.thread_id}
                      </span>
                      <span className="text-xs font-bold uppercase tracking-wider text-sky-200">
                        {item.ward}
                      </span>
                    </div>
                    <h3 className="mt-2 text-xl font-extrabold text-white">{item.hazard_type}</h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {item.is_false_alarm_risk && (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-400/15 px-3 py-1.5 text-[11px] font-extrabold text-amber-200 shadow-sm">
                        <AlertOctagon className="h-3.5 w-3.5" />
                        FALSE-ALARM WARNING
                      </span>
                    )}
                    <div className="min-w-[130px] rounded-xl border border-white/[0.08] bg-[#070d16] px-3 py-1.5">
                      <div className="flex items-center justify-between text-[10px] font-bold text-slate-400">
                        <span>ML Confidence</span>
                        <span className={`tabular-nums ${confidencePct < 60 ? 'text-amber-300' : 'text-emerald-300'}`}>
                          {confidencePct}%
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className={`h-full rounded-full ${confidencePct < 60 ? 'bg-amber-400' : 'bg-emerald-400'}`}
                          style={{ width: `${confidencePct}%` }}
                        />
                      </div>
                    </div>
                    <div className="min-w-[115px] rounded-xl border border-white/[0.08] bg-[#070d16] px-3 py-1.5">
                      <div className="flex items-center justify-between text-[10px] font-bold text-slate-400">
                        <span>Risk Index</span>
                        <span className="tabular-nums text-rose-300">{item.risk_score ?? '--'}/100</span>
                      </div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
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
                  <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-amber-400/30 bg-amber-400/10 p-3.5 text-sm leading-relaxed text-amber-100">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                    <div>
                      <strong>Sensor consistency warning:</strong>{' '}
                      {item.false_alarm_reason ||
                        item.raw_metrics?.anomaly_reason ||
                        'Single-sensor spike conflicts with neighboring humidity/station readings. Recommend Rejecting.'}
                    </div>
                  </div>
                )}

                {/* LangGraph Agent Reasoning Trace (Connected Stepper) */}
                <div className="mt-4 rounded-2xl border border-sky-400/20 bg-sky-500/[0.05] p-4">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.18em] text-sky-300">
                      <Bot className="h-3.5 w-3.5" />
                      LangGraph Agent Decision Trace
                    </span>
                    <span className="rounded-full border border-rose-400/25 bg-rose-500/10 px-2 py-0.5 text-[10px] font-bold text-rose-200">
                      Paused at Human Gate
                    </span>
                  </div>
                  <ol className="relative space-y-2.5 pl-6 text-xs leading-relaxed text-slate-300">
                    <span aria-hidden="true" className="absolute bottom-2 left-2.5 top-2 w-px bg-sky-400/25" />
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
                            className={`absolute -left-6 top-0.5 flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-black ring-2 ring-[#07111c] ${
                              isLast
                                ? 'bg-rose-500 text-white'
                                : idx === 1 && item.is_false_alarm_risk
                                ? 'bg-amber-400 text-slate-950'
                                : 'bg-sky-400 text-slate-950'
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
                  <div className="rounded-2xl border border-white/[0.07] bg-white/[0.025] p-4">
                    <div className="mb-3 text-[10px] font-extrabold uppercase tracking-[0.16em] text-emerald-200">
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
                            className="w-full rounded-xl border border-sky-200/30 bg-[#07111c] p-3 text-sm leading-relaxed text-white outline-none focus:border-sky-200/60"
                          />
                        ))}
                      </div>
                    ) : (
                      <ol className="list-decimal space-y-2 pl-4 text-sm leading-relaxed text-slate-200 marker:font-bold marker:text-emerald-200">
                        {(item.resident_steps || []).map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ol>
                    )}
                  </div>

                  <div className="rounded-2xl border border-white/[0.07] bg-white/[0.025] p-4">
                    <div className="mb-3 text-[10px] font-extrabold uppercase tracking-[0.16em] text-amber-100">
                      Commuter actions
                    </div>
                    <ol className="list-decimal space-y-2 pl-4 text-sm leading-relaxed text-slate-200 marker:font-bold marker:text-amber-100">
                      {(item.commuter_steps || []).map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ol>
                  </div>

                  <div className="rounded-2xl border border-white/[0.07] bg-white/[0.025] p-4">
                    <div className="mb-3 text-[10px] font-extrabold uppercase tracking-[0.16em] text-sky-100">
                      Coordinator actions
                    </div>
                    <ol className="list-decimal space-y-2 pl-4 text-sm leading-relaxed text-slate-200 marker:font-bold marker:text-sky-100">
                      {(item.coordinator_steps || []).map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ol>
                    {item.hindi_summary && (
                      <div className="mt-4 border-t border-white/[0.07] pt-3 text-xs leading-relaxed text-slate-400">
                        <strong className="text-slate-200">हिंदी:</strong> {item.hindi_summary}
                      </div>
                    )}
                  </div>
                </div>

                {/* Decision Reason + Action Buttons */}
                <div className="mt-5 flex flex-col gap-3 border-t border-white/[0.08] pt-4 xl:flex-row xl:items-center xl:justify-between">
                  <input
                    type="text"
                    value={reasons[item.thread_id] || ''}
                    onChange={(e) =>
                      setReasons((prev) => ({ ...prev, [item.thread_id]: e.target.value }))
                    }
                    placeholder="Optional audit note / rejection reason..."
                    className="min-h-11 w-full rounded-xl border border-white/10 bg-[#07111c] px-3.5 py-2 text-sm text-white outline-none placeholder:text-slate-500 focus:border-sky-200/50 xl:max-w-sm"
                  />

                  <div className="flex flex-wrap items-center gap-2">
                    {isEditing ? (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleAction(item, 'EDIT')}
                          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-200 px-4 py-2.5 text-sm font-extrabold text-[#092019] transition hover:bg-emerald-100 disabled:cursor-wait disabled:opacity-55"
                        >
                          <Check className="h-4 w-4" />
                          Save Edit & Broadcast
                        </button>
                        <button
                          type="button"
                          onClick={cancelEdit}
                          className="min-h-11 rounded-xl border border-white/10 px-4 py-2.5 text-sm font-semibold text-slate-300 transition hover:bg-white/[0.05] hover:text-white"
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
                          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-200 px-4 py-2.5 text-sm font-extrabold text-[#092019] transition hover:bg-emerald-100 disabled:cursor-wait disabled:opacity-55"
                        >
                          <Check className="h-4 w-4" />
                          Approve & Broadcast
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => startEdit(item)}
                          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-sky-200/20 bg-sky-200/[0.07] px-3.5 py-2.5 text-sm font-bold text-sky-100 transition hover:bg-sky-200/[0.13] disabled:cursor-wait disabled:opacity-55"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit & Approve
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleAction(item, 'REJECT')}
                          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-rose-200/20 bg-rose-200/[0.07] px-3.5 py-2.5 text-sm font-bold text-rose-100 transition hover:bg-rose-200/[0.13] disabled:cursor-wait disabled:opacity-55"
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
