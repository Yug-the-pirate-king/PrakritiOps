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
      <section className="min-w-0 rounded-3xl border border-slate-200/90 bg-white p-4 shadow-sm sm:p-5">
        <div className="mb-4 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-emerald-200 bg-emerald-50 text-emerald-700">
            <ClipboardList className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Decision history</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Drafts, approvals, edits, and rejections are recorded for review.
            </p>
          </div>
        </div>

        <p className="mb-2 text-[11px] font-medium text-slate-600 md:hidden">
          Swipe horizontally to view all columns →
        </p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[650px] text-left text-xs">
            <thead>
              <tr className="border-y border-slate-200 bg-slate-50 text-[10px] uppercase tracking-[0.14em] text-slate-500">
                <th className="py-2.5 pl-2 pr-3">Decision</th>
                <th className="py-2.5 pr-3">Ward &amp; Hazard</th>
                <th className="py-2.5 pr-3">Coordinator</th>
                <th className="py-2.5 pr-3">Reason</th>
                <th className="py-2.5 pr-2">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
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
                    ? 'border-rose-200 bg-rose-50 text-rose-700'
                    : log.action === 'AUTO_PUBLISHED'
                    ? 'border-sky-200 bg-sky-50 text-sky-700'
                    : log.action === 'DRAFTED'
                    ? 'border-amber-200 bg-amber-50 text-amber-800'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-700';

                return (
                  <tr key={`${log.thread_id}-${i}`} className="transition hover:bg-slate-50/80">
                    <td className="py-3 pl-2 pr-3">
                      <span className={`inline-block rounded-full border px-2.5 py-1 font-bold ${badgeClass}`}>
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3 pr-3">
                      <div className="font-semibold text-slate-900">{log.ward || log.alert?.ward || 'Ward'}</div>
                      <div className="text-slate-500">{log.hazard_type || log.alert?.hazard_type || 'Hazard'}</div>
                    </td>
                    <td className="py-3 pr-3 text-slate-700">{log.coordinator_name || '—'}</td>
                    <td className="max-w-xs py-3 pr-3 leading-relaxed text-slate-600">{log.reason || '—'}</td>
                    <td className="whitespace-nowrap py-3 pr-2 font-mono text-[11px] text-slate-500">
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
