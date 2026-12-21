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
      <div className="h-8 w-64 animate-pulse rounded-xl bg-slate-200" />
      <div className="mt-5 h-28 animate-pulse rounded-3xl border border-slate-200 bg-white" />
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
      <div className="app-shell flex min-h-dvh flex-col text-slate-900">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[1000] focus:rounded-xl focus:bg-slate-900 focus:px-4 focus:py-2.5 focus:text-sm focus:font-bold focus:text-white focus:shadow-lg"
        >
          Skip to main content
        </a>
        <header className="sticky top-0 z-50 border-b border-slate-200/90 bg-white/95 shadow-sm backdrop-blur-xl">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-2.5 px-3 py-2 sm:gap-3 sm:px-6 sm:py-2.5">
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 to-red-600 text-white shadow-md shadow-rose-500/20">
                <Shield className="h-5 w-5 stroke-[2.4]" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="text-[15px] font-extrabold tracking-tight text-slate-900">
                  PrakritiOps
                </div>
                <div className="hidden truncate text-[11px] font-medium text-slate-600 sm:block">
                  Mumbai Primary · North Maharashtra
                </div>
              </div>
            </div>

            <nav
              aria-label="Workspace"
              className="order-3 flex w-full items-center gap-1 rounded-2xl border border-slate-200 bg-slate-100 p-1 sm:order-none sm:mx-auto sm:w-auto"
            >
              <NavLink
                to="/"
                end
                className={({ isActive }) =>
                  `inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-bold transition sm:min-h-10 sm:flex-none sm:gap-2 sm:px-4 ${
                    isActive
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-700 hover:bg-white/70 hover:text-slate-900'
                  }`
                }
              >
                <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Start Here</span>
              </NavLink>
              <NavLink
                to="/citizen"
                className={({ isActive }) =>
                  `inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-bold transition sm:min-h-10 sm:flex-none sm:gap-2 sm:px-4 ${
                    isActive
                      ? 'bg-rose-600 text-white shadow-sm shadow-rose-600/25'
                      : 'text-slate-700 hover:bg-white/70 hover:text-slate-900'
                  }`
                }
              >
                <Smartphone className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Citizen Map</span>
              </NavLink>
              <NavLink
                to="/coordinator"
                className={({ isActive }) =>
                  `inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-bold transition sm:min-h-10 sm:flex-none sm:gap-2 sm:px-4 ${
                    isActive
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'text-slate-700 hover:bg-white/70 hover:text-slate-900'
                  }`
                }
              >
                <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Coordinator</span>
              </NavLink>
            </nav>

            <div className="ml-auto flex shrink-0 items-center gap-2">
              <span
                data-testid="network-status-pill"
                className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-extrabold tracking-wide ${
                  isOnline
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-amber-300 bg-amber-50 text-amber-900'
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
                  <span className="ml-1 rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-slate-950">
                    {queuedCount}
                  </span>
                )}
              </span>

              <button
                type="button"
                onClick={toggleSimOffline}
                aria-pressed={simOffline}
                title="Toggle simulated offline mode for quick demo testing"
                className="min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-800 shadow-xs transition hover:bg-slate-50 hover:text-slate-950 sm:min-h-10 sm:text-[11px]"
              >
                {simOffline ? 'Go Online' : 'Test Offline'}
              </button>
            </div>
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="flex min-h-0 flex-1 flex-col outline-none">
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
