import React, { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter, NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { Compass, Shield, Smartphone, UserCheck, Wifi, WifiOff } from 'lucide-react';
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
import OverviewPage from './OverviewPage';

const CoordinatorApp = lazy(() => import('./coordinator/CoordinatorApp'));

function WorkspaceLoading() {
  return (
    <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6" role="status" aria-live="polite">
      <div className="h-8 w-64 animate-pulse rounded-xl bg-white/[0.07]" />
      <div className="mt-5 h-28 animate-pulse rounded-3xl border border-white/[0.06] bg-white/[0.035]" />
      <span className="sr-only">Loading workspace</span>
    </div>
  );
}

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
      <div className="app-shell min-h-screen text-slate-100">
        <header className="sticky top-0 z-50 border-b border-white/[0.08] bg-[#07111c]/90 shadow-[0_8px_32px_rgba(0,0,0,.18)] backdrop-blur-xl">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-300 to-cyan-400 text-[#07111c] shadow-[0_8px_24px_rgba(45,212,191,.18)]">
                <Shield className="h-5 w-5 stroke-[2.4]" />
              </div>
              <div className="min-w-0">
                <div className="text-[15px] font-extrabold tracking-tight text-white">PrakritiOps</div>
                <div className="hidden truncate text-[11px] font-medium text-slate-400 sm:block">
                  Hyperlocal response · Mumbai (Main) · Delhi &amp; North Maharashtra
                </div>
              </div>
            </div>

            <nav
              aria-label="Workspace"
              className="order-3 flex w-full items-center gap-1 rounded-2xl border border-white/[0.08] bg-white/[0.035] p-1 sm:order-none sm:mx-auto sm:w-auto"
            >
              <NavLink
                to="/"
                end
                className={({ isActive }) =>
                  `inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-bold transition sm:flex-none sm:px-4 ${
                    isActive
                      ? 'bg-sky-200 text-slate-950 shadow-sm'
                      : 'text-slate-300 hover:bg-white/[0.07] hover:text-white'
                  }`
                }
              >
                <Compass className="h-4 w-4" />
                <span>Start Here</span>
              </NavLink>
              <NavLink
                to="/citizen"
                className={({ isActive }) =>
                  `inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-bold transition sm:flex-none sm:px-4 ${
                    isActive
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'text-slate-300 hover:bg-white/[0.07] hover:text-white'
                  }`
                }
              >
                <Smartphone className="h-4 w-4" />
                <span>Citizen</span>
              </NavLink>
              <NavLink
                to="/coordinator"
                className={({ isActive }) =>
                  `inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-bold transition sm:flex-none sm:px-4 ${
                    isActive
                      ? 'bg-emerald-300 text-slate-950 shadow-sm'
                      : 'text-slate-300 hover:bg-white/[0.07] hover:text-white'
                  }`
                }
              >
                <UserCheck className="h-4 w-4" />
                <span>Coordinator</span>
              </NavLink>
            </nav>

            <div className="ml-auto flex shrink-0 items-center gap-2">
              <span
                data-testid="network-status-pill"
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-extrabold tracking-wide ${
                  isOnline
                    ? 'border-emerald-300/20 bg-emerald-300/[0.08] text-emerald-200'
                    : 'border-amber-300/25 bg-amber-300/[0.1] text-amber-200'
                }`}
                aria-live="polite"
              >
                {isOnline ? (
                  <>
                    <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">ONLINE</span>
                    <span className="sm:hidden">ON</span>
                  </>
                ) : (
                  <>
                    <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">OFFLINE · CACHED</span>
                    <span className="sm:hidden">OFFLINE</span>
                  </>
                )}
                {queuedCount > 0 && (
                  <span className="ml-1 rounded-full bg-amber-300 px-1.5 py-0.5 text-[10px] font-black text-slate-950">
                    {queuedCount}
                  </span>
                )}
              </span>

              <button
                type="button"
                onClick={toggleSimOffline}
                title="Toggle simulated offline mode for quick demo testing"
                className="min-h-9 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-[11px] font-semibold text-slate-300 transition hover:border-white/20 hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
              >
                {simOffline ? 'Go Online' : 'Test Offline'}
              </button>
            </div>
          </div>
        </header>

        <main className="min-h-[calc(100vh-72px)]">
          <Routes>
            <Route path="/" element={<OverviewPage />} />
            <Route
              path="/citizen"
              element={<CitizenApp isOnline={isOnline} onQueueChanged={refreshQueueCount} />}
            />
            <Route
              path="/coordinator"
              element={
                <Suspense fallback={<WorkspaceLoading />}>
                  <CoordinatorApp isOnline={isOnline} />
                </Suspense>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
