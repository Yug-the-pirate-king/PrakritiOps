import React, { useEffect, useState } from 'react';
import { BrowserRouter, NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { Shield, Smartphone, UserCheck, Wifi, WifiOff } from 'lucide-react';
import {
  getSimulatedOffline,
  isNetworkAvailable,
  setSimulatedOffline,
  syncOfflineReports,
} from './api/client';
import { getPendingReportCount } from './db/offlineDb';
import { db as citizenDb } from './citizen/lib/db';
import { syncReportQueue } from './citizen/lib/hooks';
import CitizenApp from './citizen/CitizenApp';
import CoordinatorApp from './coordinator/CoordinatorApp';

export default function App() {
  const [isOnline, setIsOnline] = useState(isNetworkAvailable());
  const [simOffline, setSimOffline] = useState(getSimulatedOffline());
  const [queuedCount, setQueuedCount] = useState(0);

  const refreshQueueCount = async () => {
    const [legacyCount, citizenCount] = await Promise.all([
      getPendingReportCount(),
      citizenDb.reportQueue.where('status').equals('QUEUED').count().catch(() => 0),
    ]);
    setQueuedCount(legacyCount + citizenCount);
  };

  useEffect(() => {
    refreshQueueCount();

    const handleStatusChange = async () => {
      const available = isNetworkAvailable();
      setIsOnline(available);
      setSimOffline(getSimulatedOffline());
      if (available) {
        await Promise.all([syncOfflineReports(), syncReportQueue()]);
      }
      await refreshQueueCount();
    };

    window.addEventListener('online', handleStatusChange);
    window.addEventListener('offline', handleStatusChange);
    window.addEventListener('prakriti:network-change', handleStatusChange);
    window.addEventListener('prakriti:queue-change', refreshQueueCount);

    return () => {
      window.removeEventListener('online', handleStatusChange);
      window.removeEventListener('offline', handleStatusChange);
      window.removeEventListener('prakriti:network-change', handleStatusChange);
      window.removeEventListener('prakriti:queue-change', refreshQueueCount);
    };
  }, []);

  const toggleSimOffline = () => {
    setSimulatedOffline(!simOffline);
  };

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-slate-950 text-slate-100">
        {/* Persistent Top Switcher Bar */}
        <header className="sticky top-0 z-50 border-b border-slate-800 bg-slate-950/90 backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
            {/* Brand */}
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-emerald-500 text-slate-950 shadow">
                <Shield className="h-5 w-5 stroke-[2.5]" />
              </div>
              <div>
                <div className="text-base font-black tracking-tight text-white">PrakritiOps</div>
                <div className="text-[11px] font-medium text-slate-400">
                  HITL Climate Resilience • Delhi & North Maharashtra
                </div>
              </div>
            </div>

            {/* Route Switcher */}
            <nav className="flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 p-1">
              <NavLink
                to="/citizen"
                className={({ isActive }) =>
                  `inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                    isActive
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`
                }
              >
                <Smartphone className="h-3.5 w-3.5" />
                Citizen PWA
              </NavLink>
              <NavLink
                to="/coordinator"
                className={({ isActive }) =>
                  `inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                    isActive
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`
                }
              >
                <UserCheck className="h-3.5 w-3.5" />
                Coordinator Console
              </NavLink>
            </nav>

            {/* ONLINE / OFFLINE CACHED Status Pill + Quick Offline Test Toggle */}
            <div className="flex items-center gap-2">
              <span
                data-testid="network-status-pill"
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-extrabold ${
                  isOnline
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                    : 'border-amber-500/50 bg-amber-500/20 text-amber-300'
                }`}
              >
                {isOnline ? (
                  <>
                    <Wifi className="h-3.5 w-3.5" />
                    ONLINE
                  </>
                ) : (
                  <>
                    <WifiOff className="h-3.5 w-3.5" />
                    OFFLINE CACHED
                  </>
                )}
                {queuedCount > 0 && (
                  <span className="ml-1 rounded-full bg-amber-400 px-1.5 py-0.2 text-[10px] font-black text-slate-950">
                    {queuedCount} queued
                  </span>
                )}
              </span>

              <button
                type="button"
                onClick={toggleSimOffline}
                title="Toggle simulated offline mode for quick demo testing"
                className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-300 transition hover:border-slate-500 hover:text-white"
              >
                {simOffline ? 'Go Online' : 'Test Offline'}
              </button>
            </div>
          </div>
        </header>

        {/* Routes */}
        <main>
          <Routes>
            <Route path="/" element={<Navigate to="/citizen" replace />} />
            <Route
              path="/citizen"
              element={<CitizenApp isOnline={isOnline} onQueueChanged={refreshQueueCount} />}
            />
            <Route path="/coordinator" element={<CoordinatorApp isOnline={isOnline} />} />
            <Route path="*" element={<Navigate to="/citizen" replace />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
