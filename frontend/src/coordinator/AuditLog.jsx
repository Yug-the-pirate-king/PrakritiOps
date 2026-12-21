import React from 'react';
import { ClipboardList } from 'lucide-react';
import BulletinExporter from './BulletinExporter';

export default function AuditLog({ auditLogs, liveAlerts }) {
  const bulletins = (liveAlerts || []).map((alert) => {
    const matchingAudit = (auditLogs || []).find(
      (l) => l.thread_id === alert.thread_id && l.action !== 'DRAFTED'
    );
    return {
      id: alert.thread_id,
      alert_title: alert.hazard_type,
      ward: alert.ward,
      action: matchingAudit?.action || alert.status || 'APPROVED',
      steps: alert.resident_steps || [],
      hindi_summary: alert.hindi_summary,
      marathi_summary: alert.marathi_summary,
      coordinator_name:
        matchingAudit?.coordinator_name ||
        alert.edited_by ||
        (alert.status === 'AUTO_PUBLISHED' ? 'LangGraph Routine Gate' : 'Ward Coordinator'),
      time: (alert.created_at || alert.timestamp)
        ? new Date(alert.created_at || alert.timestamp).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })
        : undefined,
    };
  });

  // Include REJECTED records from auditLogs so BulletinExporter's rejection guard stays active
  const rejectedEntries = (auditLogs || [])
    .filter((l) => l.action === 'REJECTED' || l.action === 'REJECT')
    .map((l) => ({
      id: l.thread_id,
      action: l.action,
    }));

  return (
    <div className="grid grid-cols-1 gap-5 2xl:grid-cols-[minmax(0,1.5fr)_minmax(360px,.8fr)]">
      {/* Audit Trail Table */}
      <section className="min-w-0 rounded-3xl border border-white/[0.08] bg-[#0b1722]/90 p-4 shadow-[0_20px_60px_rgba(0,0,0,.16)] sm:p-5">
        <div className="mb-4 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-200/[0.08] text-emerald-100">
            <ClipboardList className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-lg font-bold text-white">Decision history</h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Drafts, approvals, edits, and rejections are recorded for review.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[650px] text-left text-xs">
            <thead>
              <tr className="border-y border-white/[0.07] bg-white/[0.025] text-[10px] uppercase tracking-[0.14em] text-slate-500">
                <th className="py-2.5 pr-3">Decision</th>
                <th className="py-2.5 pr-3">Ward & Hazard</th>
                <th className="py-2.5 pr-3">Coordinator</th>
                <th className="py-2.5 pr-3">Reason</th>
                <th className="py-2.5">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {auditLogs.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-sm text-slate-500">
                    Decisions will appear here after a draft is reviewed.
                  </td>
                </tr>
              )}
              {auditLogs.map((log, i) => {
                const badgeClass =
                  log.action === 'REJECTED'
                    ? 'bg-rose-500/20 text-rose-300'
                    : log.action === 'AUTO_PUBLISHED'
                    ? 'bg-sky-500/20 text-sky-300'
                    : log.action === 'DRAFTED'
                    ? 'bg-amber-500/20 text-amber-300'
                    : 'bg-emerald-500/20 text-emerald-300';

                return (
                  <tr key={`${log.thread_id}-${i}`} className="transition hover:bg-white/[0.025]">
                    <td className="py-3 pr-3">
                      <span className={`inline-block rounded-full border border-white/[0.06] px-2.5 py-1 font-bold ${badgeClass}`}>
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3 pr-3">
                      <div className="font-semibold text-white">{log.ward || log.alert?.ward || 'Ward'}</div>
                      <div className="text-slate-400">{log.hazard_type || log.alert?.hazard_type || 'Hazard'}</div>
                    </td>
                    <td className="py-3 pr-3 text-slate-300">{log.coordinator_name || '—'}</td>
                    <td className="max-w-xs py-3 pr-3 leading-relaxed text-slate-400">{log.reason || '—'}</td>
                    <td className="whitespace-nowrap py-3 font-mono text-[11px] text-slate-500">
                      {log.timestamp ? new Date(log.timestamp).toLocaleTimeString() : '--'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Krish's WhatsApp Bulletin Exporter wired to live alerts */}
      <BulletinExporter bulletins={[...bulletins, ...rejectedEntries]} />
    </div>
  );
}
