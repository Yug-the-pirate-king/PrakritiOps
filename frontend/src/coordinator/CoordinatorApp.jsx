import React, { useEffect, useState } from 'react';
import { Activity, Flame, RefreshCw, ShieldAlert, Zap } from 'lucide-react';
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
  { value: 'delhi_flash_flood', label: 'Delhi Flash Flood (Minto Bridge / ITO)' },
  { value: 'delhi_false_alarm', label: 'Delhi False-Alarm Sensor Spike (198mm @ 22% RH)' },
  { value: 'maharashtra_water_crisis', label: 'North Maharashtra Water Crisis (Jalgaon 44.5°C)' },
];

export default function CoordinatorApp({ isOnline }) {
  const [selectedScenario, setSelectedScenario] = useState('delhi_flash_flood');
  const [activeRegion, setActiveRegion] = useState('delhi');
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
      if (selectedScenario === 'maharashtra_water_crisis') {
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
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-5 pb-16">
      {/* Command Header + Demo Chaos Simulator */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/95 p-4 sm:p-5 shadow-xl">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-black tracking-tight text-white">
                Coordinator HITL Command Center
              </h1>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  apiMode === 'LIVE_API'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-sky-500/20 text-sky-300'
                }`}
              >
                {apiMode === 'LIVE_API' ? 'FastAPI Connected' : 'Local Contract Fallback'}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              Review ML-scored hazards, reject sensor false alarms, and authorize emergency broadcasts.
            </p>
          </div>

          {/* Demo Chaos Simulator Bar */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Demo Chaos Scenario"
              value={selectedScenario}
              onChange={(e) => setSelectedScenario(e.target.value)}
              className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-white focus:border-amber-400 focus:outline-none"
            >
              {SCENARIOS.map((sc) => (
                <option key={sc.value} value={sc.value}>
                  {sc.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              disabled={loading}
              onClick={handleRunChaos}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-slate-950 transition hover:bg-amber-300 disabled:opacity-50"
            >
              <Zap className="h-4 w-4" />
              Trigger Chaos Simulator
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={handleTriggerLive}
              className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-500/15 px-3.5 py-2 text-xs font-bold text-sky-300 transition hover:bg-sky-500/25 disabled:opacity-50"
            >
              <Activity className="h-4 w-4" />
              Run Live Cycle
            </button>

            <button
              type="button"
              onClick={refreshAll}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-300 hover:text-white"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {/* KPI Strip */}
        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-800 pt-4 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
            <div className="text-[11px] font-bold uppercase text-slate-400">Paused at HITL Gate</div>
            <div className="mt-1 flex items-center gap-2 text-2xl font-black text-rose-400">
              <ShieldAlert className="h-5 w-5" />
              {pendingApprovals.length}
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
            <div className="text-[11px] font-bold uppercase text-slate-400">Live Citizen Alerts</div>
            <div className="mt-1 flex items-center gap-2 text-2xl font-black text-emerald-400">
              <Flame className="h-5 w-5" />
              {liveAlerts.length}
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
            <div className="text-[11px] font-bold uppercase text-slate-400">Ground Citizen Pins</div>
            <div className="mt-1 text-2xl font-black text-sky-400">{citizenReports.length}</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
            <div className="text-[11px] font-bold uppercase text-slate-400">Audit Decisions</div>
            <div className="mt-1 text-2xl font-black text-amber-300">{auditLogs.length}</div>
          </div>
        </div>
      </div>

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
