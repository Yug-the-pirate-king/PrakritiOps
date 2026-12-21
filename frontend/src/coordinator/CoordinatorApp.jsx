import React, { useEffect, useState } from 'react';
import {
  Activity,
  ClipboardList,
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

  const handleRunChaos = async () => {
    setLoading(true);
    try {
      await chaosSimulate(selectedScenario);
      if (selectedScenario.startsWith('mumbai_')) {
        setActiveRegion('mumbai');
      } else if (selectedScenario === 'maharashtra_water_crisis') {
        setActiveRegion('north_maharashtra');
      } else {
        setActiveRegion('delhi');
      }
      await refreshAll();
    } finally {
      setLoading(false);
    }
  };

  const handleTriggerLive = async () => {
    setLoading(true);
    try {
      await triggerCycle(activeRegion);
      await refreshAll();
    } finally {
      setLoading(false);
    }
  };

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
              Simulations create drafts only. Emergency alerts still need coordinator approval.
            </p>
          </div>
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
            label: 'Community reports',
            value: citizenReports.length,
            detail: 'Resident ground updates',
            icon: Users,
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
