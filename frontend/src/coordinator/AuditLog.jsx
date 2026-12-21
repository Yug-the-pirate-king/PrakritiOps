import React, { useState } from 'react';
import { Check, ClipboardList, Copy, Share2 } from 'lucide-react';

function formatWhatsAppBulletin(alert) {
  if (!alert) return '';
  const steps = (alert.resident_steps || [])
    .slice(0, 3)
    .map((s, idx) => `${idx + 1}. ${s}`)
    .join('\n');

  return [
    `*PRAKRITIOPS VERIFIED ALERT — ${alert.ward}*`,
    `Hazard: *${alert.hazard_type}* (${alert.severity_tier || 'ALERT'})`,
    '',
    '*Action Steps (Residents):*',
    steps,
    '',
    alert.hindi_summary ? `*हिंदी संदेश:*\n${alert.hindi_summary}` : '',
    alert.marathi_summary ? `*मराठी संदेश:*\n${alert.marathi_summary}` : '',
    '',
    'Emergency Helplines: *112* | NDMA: *1078* | Ambulance: *108*',
    'Source: PrakritiOps Human-Approved Coordinator Bulletin',
  ]
    .filter(Boolean)
    .join('\n');
}

export default function AuditLog({ auditLogs, liveAlerts }) {
  const [copied, setCopied] = useState(false);

  const latestAlert = liveAlerts[0];
  const bulletinText = formatWhatsAppBulletin(latestAlert);

  const handleCopyBulletin = async () => {
    if (!bulletinText) return;
    try {
      await navigator.clipboard.writeText(bulletinText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard fallback ignored if blocked
    }
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
      {/* Audit Trail Table */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4 sm:p-5 shadow-lg lg:col-span-2">
        <div className="mb-3 flex items-center gap-2">
          <ClipboardList className="h-5 w-5 text-emerald-400" />
          <div>
            <h2 className="text-base font-bold text-white">Immutable HITL Audit Trail</h2>
            <p className="text-xs text-slate-400">
              Every AI draft, human approval, inline edit, and false-alarm rejection logged with accountability.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-2.5 pr-3">Decision</th>
                <th className="py-2.5 pr-3">Ward & Hazard</th>
                <th className="py-2.5 pr-3">Coordinator</th>
                <th className="py-2.5 pr-3">Reason</th>
                <th className="py-2.5">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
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
                  <tr key={`${log.thread_id}-${i}`} className="hover:bg-slate-950/50">
                    <td className="py-2.5 pr-3">
                      <span className={`inline-block rounded-full px-2.5 py-0.5 font-bold ${badgeClass}`}>
                        {log.action}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold text-white">{log.ward || log.alert?.ward || 'Ward'}</div>
                      <div className="text-slate-400">{log.hazard_type || log.alert?.hazard_type || 'Hazard'}</div>
                    </td>
                    <td className="py-2.5 pr-3 text-slate-300">{log.coordinator_name}</td>
                    <td className="py-2.5 pr-3 text-slate-400">{log.reason}</td>
                    <td className="py-2.5 whitespace-nowrap font-mono text-[11px] text-slate-500">
                      {log.timestamp ? new Date(log.timestamp).toLocaleTimeString() : '--'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* WhatsApp Community Bulletin Exporter (borrowed from HeatShield) */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4 sm:p-5 shadow-lg">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Share2 className="h-5 w-5 text-emerald-400" />
            <h2 className="text-base font-bold text-white">WhatsApp Bulletin</h2>
          </div>
          <button
            type="button"
            disabled={!bulletinText}
            onClick={handleCopyBulletin}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied!' : 'Copy Bulletin'}
          </button>
        </div>

        <p className="mb-3 text-xs text-slate-400">
          Formatted for RWA & Gram Panchayat WhatsApp groups from the latest approved alert.
        </p>

        <pre className="max-h-72 overflow-y-auto whitespace-pre-wrap rounded-xl border border-slate-800 bg-slate-950 p-3 font-sans text-xs leading-relaxed text-slate-200">
          {bulletinText || 'Approve an emergency alert to generate a shareable WhatsApp bulletin.'}
        </pre>
      </section>
    </div>
  );
}
