import React from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Bot,
  CheckCircle2,
  Cpu,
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
    title: 'Sense & Filter False Alarms',
    subtitle: 'Open-Meteo + 4 ML Models',
    desc: 'Ingests live temp, rainfall, soil moisture & AQI across Mumbai, Delhi, and North Maharashtra. IsolationForest + physics rules flag broken sensor spikes before panic spreads.',
    icon: Cpu,
    accent: 'text-sky-300 bg-sky-400/10 border-sky-400/25',
  },
  {
    step: '02',
    title: 'Human Approves Before Broadcast',
    subtitle: 'LangGraph HITL Gate',
    desc: 'Emergency alerts pause at interrupt_before=["broadcast_node"]. Coordinators inspect the Agent Decision Trace and click Approve, Edit, or Reject.',
    icon: ShieldCheck,
    accent: 'text-emerald-300 bg-emerald-400/10 border-emerald-400/25',
  },
  {
    step: '03',
    title: 'Panic-Proof Offline Action',
    subtitle: 'Citizen & Commuter PWA',
    desc: 'Delivers Today’s Ward Status, 3-step cards in English / हिंदी / मराठी, Voice read-aloud, one-tap SOS beacon, and offline hazard reporting that auto-syncs.',
    icon: WifiOff,
    accent: 'text-rose-300 bg-rose-400/10 border-rose-400/25',
  },
];

export default function OverviewPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 pb-16 sm:px-6 lg:py-10">
      {/* Dribbble-style Asymmetric Emergency Command Hero */}
      <section className="relative overflow-hidden rounded-[2rem] border border-white/[0.09] bg-gradient-to-br from-[#0d1524] via-[#09101c] to-[#130b14] p-6 shadow-[0_30px_90px_rgba(0,0,0,.45)] sm:p-10">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-rose-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-emerald-500/10 blur-3xl" />

        <div className="relative grid items-center gap-8 lg:grid-cols-[1.2fr_0.9fr]">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-rose-400/25 bg-rose-500/10 px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.18em] text-rose-200">
              <Radio className="h-3.5 w-3.5 animate-pulse" />
              Mumbai Primary · Live Crisis &amp; Everyday Ops
            </div>

            <h1 className="mt-4 text-3xl font-black leading-[1.08] tracking-tight text-white sm:text-5xl">
              Calm, human-verified action when every minute counts.
            </h1>

            <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
              <strong>PrakritiOps</strong> turns hyperlocal weather, flood, heatwave &amp; AQI signals
              into 3-step instructions for citizens and commuters—while keeping{' '}
              <span className="font-semibold text-emerald-300">
                human coordinators in strict control of every emergency alert
              </span>
              .
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                to="/coordinator"
                className="inline-flex min-h-12 items-center gap-2.5 rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-300 px-5 py-3 text-sm font-extrabold text-[#041812] shadow-[0_12px_30px_rgba(16,185,129,.25)] transition hover:brightness-105"
              >
                <UserCheck className="h-4 w-4" />
                Open Coordinator Console
                <ArrowRight className="h-4 w-4" />
              </Link>

              <Link
                to="/citizen"
                className="inline-flex min-h-12 items-center gap-2.5 rounded-2xl border border-rose-400/30 bg-rose-500/15 px-5 py-3 text-sm font-extrabold text-rose-100 shadow-[0_12px_30px_rgba(244,63,94,.12)] transition hover:bg-rose-500/25"
              >
                <Smartphone className="h-4 w-4" />
                Open Citizen SOS &amp; Safety
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-6 flex flex-wrap gap-2 text-[11px] font-bold text-slate-300">
              <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1">
                15 Monitored Wards
              </span>
              <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1">
                4 ML + Anomaly Models
              </span>
              <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1">
                LangGraph HITL Gate
              </span>
              <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1">
                100% Offline PWA
              </span>
            </div>
          </div>

          {/* Live System Preview Card */}
          <div className="rounded-3xl border border-white/10 bg-[#080d17]/95 p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/[0.07] pb-3">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500 animate-pulse" />
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-200">
                  Live Pipeline Preview
                </span>
              </div>
              <span className="rounded-full bg-emerald-400/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
                HITL ARMED
              </span>
            </div>

            <div className="mt-4 space-y-3">
              <div className="flex items-center justify-between rounded-2xl border border-rose-500/25 bg-rose-500/[0.08] p-3.5">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/20 text-rose-300">
                    <ShieldAlert className="h-5 w-5" />
                  </span>
                  <div>
                    <div className="text-xs font-extrabold text-white">Mumbai · Dadar / Hindmata</div>
                    <div className="text-[11px] text-rose-200/80">
                      Flood Risk 94/100 · Paused for Coordinator
                    </div>
                  </div>
                </div>
                <span className="tabular-nums text-lg font-black text-rose-300">94</span>
              </div>

              <div className="rounded-2xl border border-sky-400/20 bg-sky-400/[0.06] p-3.5">
                <div className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-wider text-sky-300">
                  <Bot className="h-3.5 w-3.5" />
                  Agent Decision Trace
                </div>
                <div className="mt-2 space-y-1.5 text-xs text-slate-300">
                  <div className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-sky-300" />
                    Ingested Open-Meteo + IsolationForest check
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-300" />
                    Drafted 3-step EN / हिंदी / मराठी cards
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
                    Interrupted before broadcast · Awaiting approval
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-2xl border border-emerald-400/20 bg-emerald-400/[0.07] px-3.5 py-2.5 text-xs">
                <span className="flex items-center gap-2 font-bold text-emerald-200">
                  <Activity className="h-4 w-4" />
                  Citizen PWA &amp; SOS Ready Offline
                </span>
                <span className="font-mono text-[11px] text-emerald-300">IndexedDB</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3-Step Bento */}
      <section aria-labelledby="how-it-works">
        <div className="mb-4">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-sky-300/80">
            HOW IT WORKS
          </p>
          <h2 id="how-it-works" className="mt-1 text-xl font-extrabold text-white sm:text-2xl">
            Three connected layers from signal to street safety
          </h2>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {FLOW_STEPS.map(({ step, title, subtitle, desc, icon: Icon, accent }) => (
            <article
              key={step}
              className="rounded-3xl border border-white/[0.08] bg-[#0b1220]/90 p-5 shadow-lg transition hover:border-white/[0.15]"
            >
              <div className="flex items-center justify-between">
                <span
                  className={`inline-flex h-11 w-11 items-center justify-center rounded-2xl border ${accent}`}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <span className="font-mono text-xs font-bold text-slate-500">STEP {step}</span>
              </div>
              <h3 className="mt-4 text-lg font-extrabold text-white">{title}</h3>
              <p className="mt-0.5 text-xs font-semibold text-emerald-300/85">{subtitle}</p>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-300">{desc}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Quick Walkthrough */}
      <section className="rounded-3xl border border-white/[0.08] bg-[#0b1220]/85 p-5 sm:p-6">
        <h2 className="text-base font-extrabold text-white">Try the 3-Minute Demo Loop</h2>
        <ol className="mt-3 grid gap-3 text-sm text-slate-300 sm:grid-cols-3">
          <li className="rounded-2xl border border-white/[0.06] bg-[#070b14] p-4">
            <div className="flex items-center gap-2 font-bold text-amber-200">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              1. Reject a False Alarm
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              Open <strong>Coordinator</strong> → click <strong>1. Test False Alarm</strong> → see
              the anomaly warning in the Agent Trace → click <strong>Reject</strong>.
            </p>
          </li>
          <li className="rounded-2xl border border-white/[0.06] bg-[#070b14] p-4">
            <div className="flex items-center gap-2 font-bold text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              2. Approve Mumbai Flood
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              Click <strong>2. Simulate Mumbai Flood</strong> → click{' '}
              <strong>Approve &amp; Broadcast</strong> → view it on the Citizen app.
            </p>
          </li>
          <li className="rounded-2xl border border-white/[0.06] bg-[#070b14] p-4">
            <div className="flex items-center gap-2 font-bold text-rose-200">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              3. Test Offline &amp; SOS Sync
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              Open <strong>Citizen</strong> → click <strong>Test Offline</strong> → tap{' '}
              <strong>I&apos;m Safe</strong> or submit a report → click <strong>Go Online</strong>.
            </p>
          </li>
        </ol>
      </section>
    </div>
  );
}
