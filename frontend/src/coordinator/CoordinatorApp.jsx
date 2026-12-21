import React, { useEffect, useState } from 'react';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Megaphone,
  Flame,
  RefreshCw,
  ShieldAlert,
  Users,
  Wifi,
  WifiOff,
  Zap,
} from 'lucide-react';
import {
  chaosSimulate,
  convertReportToAdvisory,
  getAuditLog,
  getCitizenReports,
  getLiveAlerts,
  getPendingApprovals,
  submitDecision,
  triggerCycle,
} from '../api/client';
import ApprovalQueue from './ApprovalQueue';
import AuditLog from './AuditLog';
import RiskMap from './RiskMap';

const SCENARIOS = [
  { value: 'mumbai_flash_flood', label: 'Mumbai Flash Flood (Dadar / Hindmata)' },
  { value: 'mumbai_false_alarm', label: 'Mumbai False-Alarm Sensor Spike (Andheri 195mm @ 21% RH)' },
  { value: 'mumbai_heat_humidity', label: 'Mumbai Coastal Heat & Humidity (BKC 48.6°C HI)' },
  { value: 'delhi_flash_flood', label: 'Delhi Flash Flood (Minto Bridge / ITO)' },
  { value: 'delhi_false_alarm', label: 'Delhi False-Alarm Sensor Spike (198mm @ 22% RH)' },
  { value: 'delhi_aqi_heatwave', label: 'Delhi Severe AQI & Heatwave (PM2.5 245 / 44.2°C)' },
  { value: 'maharashtra_water_crisis', label: 'North Maharashtra Water Crisis (Jalgaon 44.5°C)' },
];

export default function CoordinatorApp({ isOnline }) {
  const [selectedScenario, setSelectedScenario] = useState('mumbai_flash_flood');
  const [activeRegion, setActiveRegion] = useState('mumbai');
  const [pendingApprovals, setPendingApprovals] = useState([]);
  const [liveAlerts, setLiveAlerts] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [citizenReports, setCitizenReports] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busyThreadId, setBusyThreadId] = useState(null);
  const [busyReportId, setBusyReportId] = useState(null);
  const [convertedIds, setConvertedIds] = useState([]);
  const [apiMode, setApiMode] = useState('DEMO_FALLBACK');

  const refreshAll = async () => {
    const [pendingRes, liveRes, auditRes, reports] = await Promise.all([
      getPendingApprovals(),
      getLiveAlerts(),
      getAuditLog(),
      getCitizenReports(),
    ]);
    setPendingApprovals(pendingRes.approvals);
    setLiveAlerts(liveRes.alerts);
    setAuditLogs(auditRes.logs);
    setCitizenReports(reports);
    setApiMode(pendingRes.source === 'LIVE_API' ? 'LIVE_API' : 'DEMO_FALLBACK');
  };

  useEffect(() => {
    refreshAll();
    const timer = setInterval(refreshAll, 10000);
    return () => clearInterval(timer);
  }, [isOnline]);

  const runScenario = async (scenarioId) => {
    setLoading(true);
    try {
      setSelectedScenario(scenarioId);
      await chaosSimulate(scenarioId);
      if (scenarioId.startsWith('mumbai_')) {
        setActiveRegion('mumbai');
      } else if (scenarioId === 'maharashtra_water_crisis') {
        setActiveRegion('north_maharashtra');
      } else {
        setActiveRegion('delhi');
      }
      await refreshAll();
    } finally {
      setLoading(false);
    }
  };

  const handleRunChaos = () => runScenario(selectedScenario);

  const handleTriggerLive = async () => {
    setLoading(true);
    try {
      await triggerCycle(activeRegion);
      await refreshAll();
    } finally {
      setLoading(false);
    }
  };

  const handleConvertReport = async (reportId) => {
    setBusyReportId(reportId);
    try {
      await convertReportToAdvisory(reportId, 'Krish (Ward Coordinator)');
      setConvertedIds((prev) => [...new Set([...prev, reportId])]);
      await refreshAll();
    } finally {
      setBusyReportId(null);
    }
  };

  const safeReports = citizenReports.filter((r) => r.report_type === 'SAFE');
  const hazardReports = citizenReports.filter((r) => r.report_type !== 'SAFE');
  const safeByWard = safeReports.reduce((acc, r) => {
    const key = r.ward || 'Unknown Ward';
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  const handleDecide = async (decision) => {
    setBusyThreadId(decision.thread_id);
    try {
      await submitDecision(decision);
      await refreshAll();
    } finally {
      setBusyThreadId(null);
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 pb-16 sm:px-6 lg:py-8">
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-emerald-300/75">
            RESPONSE OPERATIONS <span className="px-1 text-slate-600">/</span> MUMBAI (MAIN) · DELHI & MAHARASHTRA
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              Coordinator command center
            </h1>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${
                apiMode === 'LIVE_API'
                  ? 'border-emerald-300/20 bg-emerald-300/[0.08] text-emerald-200'
                  : 'border-sky-300/20 bg-sky-300/[0.08] text-sky-200'
              }`}
            >
              {apiMode === 'LIVE_API' ? <Wifi size={13} /> : <WifiOff size={13} />}
              {apiMode === 'LIVE_API' ? 'Connected to live API' : 'Demo data'}
            </span>
          </div>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">
            Review local signals, verify the draft, then decide what reaches the public.
          </p>
        </div>
        <button
          type="button"
          onClick={refreshAll}
          className="inline-flex min-h-10 items-center justify-center gap-2 self-start rounded-xl border border-white/10 bg-white/[0.04] px-3.5 text-sm font-semibold text-slate-200 transition hover:border-white/20 hover:bg-white/[0.08] sm:self-auto"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh data
        </button>
      </section>

      <section className="rounded-3xl border border-white/[0.08] bg-[#0b1722]/90 p-4 shadow-[0_20px_60px_rgba(0,0,0,.18)] sm:p-5">
        <div className="mb-4 flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-300/[0.1] text-amber-200">
            <Zap size={19} />
          </div>
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-amber-200/75">DEMO CONTROLS</p>
            <h2 className="mt-1 text-base font-bold text-white">Run a response scenario</h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              New here? Click any quick button below — AI drafts the alert and pauses in the Approval Queue below until you Approve or Reject.
            </p>
          </div>
        </div>

        <div className="mb-3 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => runScenario('mumbai_false_alarm')}
            className="rounded-xl border border-amber-300/25 bg-amber-300/[0.08] px-3 py-2 text-xs font-bold text-amber-100 transition hover:bg-amber-300/[0.15] disabled:opacity-50"
          >
            1. Test False Alarm (Andheri Sensor)
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => runScenario('mumbai_flash_flood')}
            className="rounded-xl border border-rose-300/25 bg-rose-300/[0.08] px-3 py-2 text-xs font-bold text-rose-100 transition hover:bg-rose-300/[0.15] disabled:opacity-50"
          >
            2. Simulate Mumbai Flood (Dadar / Hindmata)
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => runScenario('delhi_aqi_heatwave')}
            className="rounded-xl border border-sky-300/25 bg-sky-300/[0.08] px-3 py-2 text-xs font-bold text-sky-100 transition hover:bg-sky-300/[0.15] disabled:opacity-50"
          >
            3. Simulate Delhi Severe AQI + Heat
          </button>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-[minmax(240px,1fr)_auto_auto]">
          <select
            aria-label="Demo scenario"
            value={selectedScenario}
            onChange={(e) => setSelectedScenario(e.target.value)}
            className="min-h-11 min-w-0 rounded-xl border border-white/10 bg-[#07111c] px-3.5 text-sm font-semibold text-white outline-none transition hover:border-white/20 focus:border-amber-200/60"
          >
            {SCENARIOS.map((scenario) => (
              <option key={scenario.value} value={scenario.value}>
                {scenario.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={loading}
            onClick={handleRunChaos}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-amber-200 px-4 text-sm font-extrabold text-[#251b05] transition hover:bg-amber-100 disabled:cursor-wait disabled:opacity-55"
          >
            <Zap size={16} />
            Run simulation
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={handleTriggerLive}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-sky-200/20 bg-sky-200/[0.08] px-4 text-sm font-bold text-sky-100 transition hover:bg-sky-200/[0.14] disabled:cursor-wait disabled:opacity-55"
          >
            <Activity size={16} />
            Check live risk
          </button>
        </div>
      </section>

      <section aria-label="Situation summary" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[
          {
            label: 'Needs your decision',
            value: pendingApprovals.length,
            detail: 'Emergency drafts on hold',
            icon: ShieldAlert,
            color: 'text-rose-200',
            accent: 'bg-rose-300/[0.08]',
          },
          {
            label: 'Public alerts',
            value: liveAlerts.length,
            detail: 'Approved or routine',
            icon: Flame,
            color: 'text-emerald-200',
            accent: 'bg-emerald-300/[0.08]',
          },
          {
            label: 'Safe check-ins',
            value: safeReports.length,
            detail: `${hazardReports.length} active ground hazard reports`,
            icon: CheckCircle2,
            color: 'text-sky-200',
            accent: 'bg-sky-300/[0.08]',
          },
          {
            label: 'Audit entries',
            value: auditLogs.length,
            detail: 'Recorded decisions',
            icon: ClipboardList,
            color: 'text-amber-100',
            accent: 'bg-amber-200/[0.08]',
          },
        ].map(({ label, value, detail, icon: Icon, color, accent }) => (
          <article key={label} className="rounded-2xl border border-white/[0.08] bg-[#0b1722]/85 p-4 sm:p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-slate-400">{label}</p>
                <p className={`mt-2 text-3xl font-extrabold tracking-tight ${color}`} aria-live="polite">{value}</p>
              </div>
              <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${accent} ${color}`}>
                <Icon size={17} />
              </span>
            </div>
            <p className="mt-2 text-[11px] text-slate-500">{detail}</p>
          </article>
        ))}
      </section>

      {/* HITL Approval Queue */}
      <ApprovalQueue
        pendingApprovals={pendingApprovals}
        onDecide={handleDecide}
        busyThreadId={busyThreadId}
      />

      {/* Closed-Loop Community Ground Reports & Safe Check-ins */}
      <section className="overflow-hidden rounded-3xl border border-white/[0.08] bg-[#0b1722]/90 p-4 shadow-[0_20px_60px_rgba(0,0,0,.18)] sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-sky-300/[0.1] text-sky-200">
              <Users className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg font-bold text-white">Citizen ↔ Coordinator Coordination Loop</h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Convert incoming resident hazard reports directly into Commuter Advisories and track ward Safe Check-ins.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {Object.entries(safeByWard).map(([wardName, count]) => (
              <span
                key={wardName}
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/20 bg-emerald-300/[0.08] px-3 py-1 text-xs font-bold text-emerald-200"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {wardName}: {count} Safe
              </span>
            ))}
          </div>
        </div>

        {hazardReports.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-white/10 bg-[#07111c]/60 px-4 py-6 text-center text-xs text-slate-400">
            No pending ground hazard reports yet. Submit a report in Citizen PWA to test 1-click advisory conversion.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {hazardReports.slice(0, 6).map((rep) => {
              const isConverted =
                convertedIds.includes(rep.id) ||
                liveAlerts.some((a) => a.thread_id === `adv-${rep.id}`);
              return (
                <div
                  key={rep.id}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#07111c]/80 p-4"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-full bg-amber-300/15 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-200">
                        {rep.report_type}
                      </span>
                      {rep.created_offline && (
                        <span className="rounded-full bg-sky-300/15 px-2 py-0.5 text-[10px] font-bold text-sky-200">
                          Synced from Offline Queue
                        </span>
                      )}
                    </div>
                    <div className="mt-2 text-sm font-bold text-white">{rep.ward}</div>
                    {rep.note && <p className="mt-1 text-xs text-slate-300">{rep.note}</p>}
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
                    <span className="font-mono text-[11px] text-slate-500">
                      {rep.timestamp ? new Date(rep.timestamp).toLocaleTimeString() : '--'}
                    </span>
                    {isConverted ? (
                      <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300/20 bg-emerald-300/[0.1] px-3 py-1.5 text-xs font-bold text-emerald-200">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Published to Commuters
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={busyReportId === rep.id}
                        onClick={() => handleConvertReport(rep.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-sky-300 px-3 py-1.5 text-xs font-extrabold text-[#071521] transition hover:bg-sky-200 disabled:opacity-50"
                      >
                        <Megaphone className="h-3.5 w-3.5" />
                        Convert to Commuter Advisory
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Hyperlocal Map */}
      <RiskMap
        activeRegion={activeRegion}
        onRegionChange={setActiveRegion}
        pendingApprovals={pendingApprovals}
        liveAlerts={liveAlerts}
        citizenReports={citizenReports}
      />

      {/* Audit Log & WhatsApp Bulletin */}
      <AuditLog auditLogs={auditLogs} liveAlerts={liveAlerts} />
    </div>
  );
}
