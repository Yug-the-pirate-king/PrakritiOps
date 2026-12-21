import React from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Bot,
  CheckCircle2,
  Cpu,
  MapPin,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  UserCheck,
  WifiOff,
} from 'lucide-react';

const FLOW_STEPS = [
  {
    step: '01',
    icon: Cpu,
    accent: 'text-sky-700 bg-sky-50 border-sky-200',
    title: 'Everyday Safety & Multi-Signal AI',
    description:
      'Monitors live ward conditions day-to-day (AQI, heat, water stress) and scores flood/hazard risk via RandomForest + IsolationForest.',
  },
  {
    step: '02',
    icon: UserCheck,
    accent: 'text-amber-700 bg-amber-50 border-amber-200',
    title: 'Human-in-the-Loop Command',
    description:
      'Low-confidence anomalies or false alarms pause automatically for a human coordinator. Inspect the LangGraph reasoning trace and approve or reject in 1 click.',
  },
  {
    step: '03',
    icon: Smartphone,
    accent: 'text-emerald-700 bg-emerald-50 border-emerald-200',
    title: 'Map-First Citizen PWA & SOS Loop',
    description:
      'Residents get an offline-ready safety map with daily ward status, voice alerts, one-tap Check In ("I\'m Safe"), and an SOS distress signal.',
  },
];

const DEMO_WALKTHROUGH = [
  {
    num: '1',
    role: 'Citizen App',
    title: 'Check Everyday Safety & Map',
    desc: 'Open Citizen Map to see your ward pill, live temp/AQI telemetry, today’s routine commute advisory, and nearest open shelter pins.',
    link: '/citizen',
    cta: 'Open Citizen Map',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  {
    num: '2',
    role: 'Coordinator',
    title: 'Inspect Agent Trace & Decide',
    desc: 'Trigger a Mumbai flash flood or false alarm in Coordinator Command, review the 4-step LangGraph decision trace, and Approve or Reject.',
    link: '/coordinator',
    cta: 'Open Coordinator',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  {
    num: '3',
    role: 'Closed Loop',
    title: 'Check In & Offline Resilience',
    desc: 'Tap "Check In (I\'m Safe)" or report an obstruction in Citizen Map, toggle Test Offline in the top bar, and convert reports into commuter advisories.',
    link: '/citizen',
    cta: 'Try Check In & SOS',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
  },
];

export default function OverviewPage() {
  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-[#F1F5F9] text-slate-900">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
        {/* Hero Card */}
        <section className="rounded-3xl bg-white border border-slate-200/90 shadow-sm p-6 sm:p-8 lg:p-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-5">
              <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 border border-emerald-200 px-3.5 py-1.5 text-xs font-semibold text-emerald-700">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                Live Mumbai Operations · Day-to-Day &amp; Emergency AI
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-[2.6rem] font-extrabold tracking-tight text-slate-900 leading-[1.12]">
                Calm, map-first safety from daily commute advisories to flash-flood SOS.
              </h1>

              <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
                PrakritiOps pairs hyperlocal ML hazard verification and transparent LangGraph reasoning with a bright, mobile-first citizen safety map that stays useful every day—and stays interactive offline.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to="/citizen"
                  className="inline-flex items-center gap-2 rounded-full bg-[#FF3B30] hover:bg-[#e63329] px-5 py-3 text-sm font-bold text-white shadow-sm shadow-rose-500/25 transition"
                >
                  <MapPin className="w-4 h-4" />
                  Launch Citizen Safety Map
                  <ArrowRight className="w-4 h-4" />
                </Link>

                <Link
                  to="/coordinator"
                  className="inline-flex items-center gap-2 rounded-full bg-slate-900 hover:bg-slate-800 px-5 py-3 text-sm font-bold text-white shadow-sm transition"
                >
                  <ShieldAlert className="w-4 h-4 text-amber-400" />
                  Open Coordinator Command
                </Link>

                <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600">
                  <WifiOff className="w-3.5 h-3.5 text-slate-500" />
                  IndexedDB + PWA Map Cache Ready
                </span>
              </div>
            </div>

            {/* Light Dribbble-Style Live Pipeline Preview Widget */}
            <div className="lg:col-span-5">
              <div className="rounded-3xl bg-[#F8FAFC] border border-slate-200 p-5 shadow-inner space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="h-8 w-8 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-sm">
                      <Bot className="w-4 h-4" />
                    </span>
                    <div>
                      <p className="text-xs font-bold text-slate-900">Mumbai Ward 4 · Kurla West</p>
                      <p className="text-[11px] text-slate-500">19.0728°N, 72.8826°E</p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    Live Tracking
                  </span>
                </div>

                {/* Telemetry Snapshot */}
                <div className="rounded-2xl bg-white border border-slate-200 p-3.5 shadow-xs space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-600 flex items-center gap-1.5">
                      <Activity className="w-3.5 h-3.5 text-blue-600" />
                      ML Hazard Confidence
                    </span>
                    <span className="font-bold tabular-nums text-emerald-700">94% Verified</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full w-[94%] rounded-full bg-gradient-to-r from-blue-500 to-emerald-500" />
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                    <div className="rounded-xl bg-slate-50 border border-slate-100 py-1.5 px-2">
                      <p className="text-[10px] font-medium text-slate-500">Stage 1</p>
                      <p className="text-xs font-bold text-slate-900">Routine / Safe</p>
                    </div>
                    <div className="rounded-xl bg-amber-50/70 border border-amber-200/70 py-1.5 px-2">
                      <p className="text-[10px] font-medium text-amber-700">HITL Gate</p>
                      <p className="text-xs font-bold text-amber-900">Pause &lt; 65%</p>
                    </div>
                    <div className="rounded-xl bg-rose-50 border border-rose-200/80 py-1.5 px-2">
                      <p className="text-[10px] font-medium text-rose-700">SOS Kit</p>
                      <p className="text-xs font-bold text-rose-900">1-Tap 112</p>
                    </div>
                  </div>
                </div>

                {/* Mini Check-In + SOS Mirror */}
                <div className="flex items-center justify-between gap-2 pt-1">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 text-white px-3.5 py-2 text-xs font-bold shadow-sm">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Check In (I&apos;m Safe)
                  </div>
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FF3B30] text-white px-4 py-2 text-xs font-extrabold shadow-sm">
                    <Radio className="w-3.5 h-3.5" />
                    SOS Dispatch
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How PrakritiOps Works (3-Column Light Bento) */}
        <section className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
              How It Coordinates Action
            </h2>
            <span className="text-xs font-medium text-slate-500">
              Citizen ↔ ML Engine ↔ Coordinator
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {FLOW_STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="rounded-3xl bg-white border border-slate-200/90 p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span
                        className={`inline-flex h-10 w-10 items-center justify-center rounded-2xl border ${item.accent}`}
                      >
                        <Icon className="w-5 h-5" />
                      </span>
                      <span className="text-xs font-bold tabular-nums text-slate-400">
                        STEP {item.step}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900">{item.title}</h3>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 3-Minute Demo Walkthrough */}
        <section className="rounded-3xl bg-white border border-slate-200/90 shadow-sm p-6 sm:p-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-600" />
                3-Minute Interactive Demo Guide
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                Follow these three quick actions to experience the full closed-loop emergency workflow.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {DEMO_WALKTHROUGH.map((step) => (
              <div
                key={step.num}
                className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${step.badgeClass}`}
                    >
                      {step.role}
                    </span>
                    <span className="h-6 w-6 rounded-full bg-white border border-slate-200 text-xs font-bold text-slate-700 flex items-center justify-center">
                      {step.num}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">{step.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{step.desc}</p>
                </div>

                <Link
                  to={step.link}
                  className="inline-flex items-center justify-between rounded-xl bg-white border border-slate-200 hover:border-slate-300 px-3.5 py-2 text-xs font-bold text-slate-800 shadow-2xs transition"
                >
                  {step.cta}
                  <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
                </Link>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
