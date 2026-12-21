import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Cpu,
  ShieldCheck,
  Smartphone,
  UserCheck,
  WifiOff,
} from 'lucide-react';

const FLOW_STEPS = [
  {
    step: '01',
    title: 'Detect & Filter False Alarms',
    subtitle: 'Open-Meteo + 4 ML Models',
    desc: 'Fetches live temperature, rain, soil moisture & AQI across Mumbai, Delhi, and North Maharashtra. IsolationForest + physics rules flag broken sensor spikes before they cause panic.',
    icon: Cpu,
    accent: 'text-sky-200 bg-sky-300/10 border-sky-300/20',
  },
  {
    step: '02',
    title: 'Human Approves Before Broadcast',
    subtitle: 'LangGraph HITL Gate',
    desc: 'Emergency alerts pause automatically at interrupt_before=["broadcast_node"]. Coordinators see the AI Agent Decision Trace and click Approve, Edit, or Reject.',
    icon: ShieldCheck,
    accent: 'text-emerald-200 bg-emerald-300/10 border-emerald-300/20',
  },
  {
    step: '03',
    title: 'Clear Action — Even Offline',
    subtitle: 'Citizen & Commuter PWA',
    desc: 'Residents and commuters get Today’s Ward Status, 3-step cards in English / हिंदी / मराठी, Voice read-aloud, SOS flasher, and offline hazard reports that sync back to the map.',
    icon: WifiOff,
    accent: 'text-amber-200 bg-amber-300/10 border-amber-300/20',
  },
];

export default function OverviewPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 pb-16 sm:px-6 lg:py-12">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-gradient-to-br from-emerald-400/[0.08] via-[#0b1722] to-sky-400/[0.06] p-6 shadow-[0_24px_80px_rgba(0,0,0,.28)] sm:p-10">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-300/25 bg-emerald-300/10 px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.18em] text-emerald-200">
            <Bot className="h-3.5 w-3.5" />
            Human-in-the-Loop Climate Resilience
          </div>

          <h1 className="mt-4 text-3xl font-black tracking-tight text-white sm:text-4xl lg:text-5xl">
            Hyperlocal climate risk turned into calm, verified action.
          </h1>

          <p className="mt-4 text-base leading-relaxed text-slate-300 sm:text-lg">
            <strong>PrakritiOps</strong> helps cities like <strong>Mumbai</strong>,{' '}
            <strong>Delhi NCR</strong>, and <strong>North Maharashtra</strong> manage everyday
            weather/AQI advisories and sudden floods or heatwaves—while guaranteeing{' '}
            <span className="text-emerald-200">AI never broadcasts an emergency without human approval</span>.
          </p>

          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              to="/coordinator"
              className="inline-flex min-h-12 items-center gap-2.5 rounded-2xl bg-emerald-300 px-5 py-3 text-sm font-extrabold text-[#061c15] shadow-lg transition hover:bg-emerald-200"
            >
              <UserCheck className="h-4 w-4" />
              Open Coordinator Console
              <ArrowRight className="h-4 w-4" />
            </Link>

            <Link
              to="/citizen"
              className="inline-flex min-h-12 items-center gap-2.5 rounded-2xl border border-white/15 bg-white/[0.07] px-5 py-3 text-sm font-bold text-white transition hover:bg-white/[0.12]"
            >
              <Smartphone className="h-4 w-4" />
              Open Citizen Safety App
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* 3-Step Architecture Explained Simply */}
      <section aria-labelledby="how-it-works">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-sky-300/80">
              HOW IT WORKS IN 30 SECONDS
            </p>
            <h2 id="how-it-works" className="mt-1 text-xl font-extrabold text-white sm:text-2xl">
              From live sensor data to verified street-level safety
            </h2>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {FLOW_STEPS.map(({ step, title, subtitle, desc, icon: Icon, accent }) => (
            <article
              key={step}
              className="flex flex-col justify-between rounded-3xl border border-white/[0.08] bg-[#0b1722]/90 p-5"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-2xl border ${accent}`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="font-mono text-xs font-bold text-slate-500">STEP {step}</span>
                </div>
                <h3 className="mt-4 text-lg font-extrabold text-white">{title}</h3>
                <p className="mt-0.5 text-xs font-semibold text-emerald-300/85">{subtitle}</p>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-300">{desc}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Quick Demo Walkthrough */}
      <section className="rounded-3xl border border-white/[0.08] bg-[#0b1722]/85 p-5 sm:p-6">
        <h2 className="text-base font-extrabold text-white">Quick Walkthrough to Try Right Now</h2>
        <ol className="mt-3 grid gap-3 text-sm text-slate-300 sm:grid-cols-3">
          <li className="rounded-2xl border border-white/[0.06] bg-[#07111c]/80 p-4">
            <div className="flex items-center gap-2 font-bold text-amber-200">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              1. Reject a False Alarm
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              Go to <strong>Coordinator</strong> → click <strong>Step 1: Test False Alarm</strong> → see the yellow anomaly flag in the Agent Trace → click <strong>Reject</strong>.
            </p>
          </li>
          <li className="rounded-2xl border border-white/[0.06] bg-[#07111c]/80 p-4">
            <div className="flex items-center gap-2 font-bold text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              2. Approve Mumbai Flood
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              Click <strong>Step 2: Simulate Mumbai Flood</strong> → click <strong>Approve &amp; Broadcast</strong> → watch it appear on the Citizen app.
            </p>
          </li>
          <li className="rounded-2xl border border-white/[0.06] bg-[#07111c]/80 p-4">
            <div className="flex items-center gap-2 font-bold text-sky-200">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              3. Test Offline &amp; Sync Loop
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              Go to <strong>Citizen</strong> → click <strong>Test Offline</strong> → submit a report or <strong>I&apos;m Safe</strong> → click <strong>Go Online</strong> → convert it on the Coordinator dashboard.
            </p>
          </li>
        </ol>
      </section>
    </div>
  );
}
