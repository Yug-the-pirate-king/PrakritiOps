import React, { useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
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
    <section className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4 sm:p-5 shadow-lg">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <PauseCircle className="h-5 w-5 text-rose-400" />
          <div>
            <h2 className="text-base font-bold text-white">
              LangGraph HITL Approval Queue ({pendingApprovals.length})
            </h2>
            <p className="text-xs text-slate-400">
              Paused at <code className="text-sky-300">interrupt_before=["broadcast_node"]</code> — AI cannot broadcast until you decide.
            </p>
          </div>
        </div>

        <input
          type="text"
          aria-label="Coordinator Name"
          value={coordinatorName}
          onChange={(e) => setCoordinatorName(e.target.value)}
          placeholder="Coordinator Name"
          className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-200 focus:border-sky-500 focus:outline-none"
        />
      </div>

      {pendingApprovals.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 bg-slate-950/60 py-10 text-center">
          <ShieldCheck className="h-8 w-8 text-emerald-400" />
          <p className="mt-2 text-sm font-semibold text-slate-200">
            No emergencies currently paused for approval.
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Use the Demo Chaos Simulator above to inject a Flash Flood, False-Alarm Spike, or Water Crisis.
          </p>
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
                className={`rounded-2xl border p-4 transition ${
                  item.is_false_alarm_risk
                    ? 'border-yellow-500/60 bg-yellow-950/15'
                    : 'border-rose-500/40 bg-slate-950/70'
                }`}
              >
                {/* Header Row */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-300">
                        {item.thread_id}
                      </span>
                      <span className="text-xs font-bold uppercase tracking-wider text-sky-400">
                        {item.ward}
                      </span>
                    </div>
                    <h3 className="mt-1 text-lg font-extrabold text-white">{item.hazard_type}</h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {item.is_false_alarm_risk && (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-yellow-400/60 bg-yellow-500/20 px-3 py-1 text-xs font-black text-yellow-300">
                        <AlertOctagon className="h-3.5 w-3.5" />
                        FALSE-ALARM WARNING
                      </span>
                    )}
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-bold ${
                        confidencePct < 60
                          ? 'bg-yellow-500/20 text-yellow-300'
                          : 'bg-emerald-500/20 text-emerald-300'
                      }`}
                    >
                      ML Confidence: {confidencePct}%
                    </span>
                    <span className="rounded-full bg-rose-500/20 px-3 py-1 text-xs font-bold text-rose-300">
                      Risk: {item.risk_score ?? '--'}/100
                    </span>
                  </div>
                </div>

                {/* False-Alarm Diagnostic Note */}
                {item.is_false_alarm_risk && (
                  <div className="mt-3 flex items-start gap-2 rounded-xl border border-yellow-500/40 bg-yellow-500/10 p-3 text-xs text-yellow-200">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-yellow-400" />
                    <div>
                      <strong>IsolationForest Anomaly Alert:</strong>{' '}
                      {item.false_alarm_reason ||
                        item.raw_metrics?.anomaly_reason ||
                        'Single-sensor spike conflicts with neighboring humidity/station readings. Recommend Rejecting.'}
                    </div>
                  </div>
                )}

                {/* Drafted 3-Step Plans */}
                <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-3">
                  <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-3">
                    <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                      Resident 3-Step Draft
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
                            className="w-full rounded-lg border border-sky-500/50 bg-slate-950 p-2 text-xs text-white focus:outline-none"
                          />
                        ))}
                      </div>
                    ) : (
                      <ol className="list-decimal space-y-1.5 pl-4 text-xs text-slate-200">
                        {(item.resident_steps || []).map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ol>
                    )}
                  </div>

                  <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-3">
                    <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-amber-400">
                      Commuter 3-Step Draft
                    </div>
                    <ol className="list-decimal space-y-1.5 pl-4 text-xs text-slate-200">
                      {(item.commuter_steps || []).map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ol>
                  </div>

                  <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-3">
                    <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-sky-400">
                      Coordinator Ops & Bilingual Summary
                    </div>
                    <ol className="list-decimal space-y-1.5 pl-4 text-xs text-slate-200">
                      {(item.coordinator_steps || []).map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ol>
                    {item.hindi_summary && (
                      <div className="mt-2 border-t border-slate-800 pt-2 text-[11px] text-slate-400">
                        <strong className="text-slate-300">HI:</strong> {item.hindi_summary}
                      </div>
                    )}
                  </div>
                </div>

                {/* Decision Reason + Action Buttons */}
                <div className="mt-4 flex flex-col gap-3 border-t border-slate-800 pt-3 sm:flex-row sm:items-center sm:justify-between">
                  <input
                    type="text"
                    value={reasons[item.thread_id] || ''}
                    onChange={(e) =>
                      setReasons((prev) => ({ ...prev, [item.thread_id]: e.target.value }))
                    }
                    placeholder="Optional audit note / rejection reason..."
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none sm:max-w-sm"
                  />

                  <div className="flex flex-wrap items-center gap-2">
                    {isEditing ? (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleAction(item, 'EDIT')}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                        >
                          <Check className="h-4 w-4" />
                          Save Edit & Broadcast
                        </button>
                        <button
                          type="button"
                          onClick={cancelEdit}
                          className="rounded-xl border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-300 hover:text-white"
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
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
                        >
                          <Check className="h-4 w-4" />
                          Approve & Broadcast
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => startEdit(item)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-500/15 px-3.5 py-2 text-xs font-bold text-sky-300 transition hover:bg-sky-500/25 disabled:opacity-50"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit & Approve
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleAction(item, 'REJECT')}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2 text-xs font-bold text-rose-300 transition hover:bg-rose-500/25 disabled:opacity-50"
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
