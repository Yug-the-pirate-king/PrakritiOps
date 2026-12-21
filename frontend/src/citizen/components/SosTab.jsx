import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Flashlight,
  Phone,
  Radio,
  ShieldCheck,
  TriangleAlert,
} from 'lucide-react';

const NUMBERS = [
  { num: '108', key: 'n108', accent: 'text-rose-300 border-rose-400/20 bg-rose-500/10' },
  { num: '1078', key: 'n1078', accent: 'text-amber-200 border-amber-400/20 bg-amber-500/10' },
  { num: '101', key: 'n101', accent: 'text-sky-200 border-sky-400/20 bg-sky-500/10' },
];

// Morse SOS: · · ·  — — —  · · ·   (1 unit = 300 ms -> under 3 flashes/sec)
const UNIT = 300;
function sosPattern() {
  const seq = [];
  const letter = (marks) =>
    marks.forEach((m, i) => {
      seq.push([true, m === '.' ? 1 : 3]);
      if (i < marks.length - 1) seq.push([false, 1]);
    });
  letter(['.', '.', '.']);
  seq.push([false, 3]);
  letter(['-', '-', '-']);
  seq.push([false, 3]);
  letter(['.', '.', '.']);
  seq.push([false, 7]);
  return seq;
}

function SosFlasher({ s, onClose }) {
  const [on, setOn] = useState(false);
  const audioRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    let timer;
    let wakeLock;
    const seq = sosPattern();

    navigator.wakeLock?.request?.('screen').then((w) => (wakeLock = w)).catch(() => {});

    let ctx, osc, gain;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      osc = ctx.createOscillator();
      gain = ctx.createGain();
      osc.frequency.value = 880;
      gain.gain.value = 0;
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      audioRef.current = ctx;
    } catch {
      /* audio not available */
    }

    let i = 0;
    const step = () => {
      if (cancelled) return;
      const [isOn, units] = seq[i % seq.length];
      setOn(isOn);
      if (gain) gain.gain.value = isOn ? 0.25 : 0;
      if (isOn && navigator.vibrate) navigator.vibrate(units * UNIT);
      i++;
      timer = setTimeout(step, units * UNIT);
    };
    step();

    return () => {
      cancelled = true;
      clearTimeout(timer);
      navigator.vibrate?.(0);
      try {
        osc?.stop();
        ctx?.close();
      } catch {
        /* ignore */
      }
      wakeLock?.release?.().catch(() => {});
    };
  }, []);

  return (
    <button
      onClick={onClose}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-end pb-16 transition-none ${
        on ? 'bg-white' : 'bg-black'
      }`}
      aria-label={s.stopSignal}
    >
      <span
        className={`text-6xl font-black tracking-[0.3em] ${
          on ? 'text-black' : 'text-white/40'
        }`}
      >
        SOS
      </span>
      <span
        className={`mt-4 rounded-full px-5 py-2 text-lg font-bold ${
          on ? 'bg-black text-white' : 'bg-white/15 text-white'
        }`}
      >
        {s.stopSignal}
      </span>
    </button>
  );
}

export default function SosTab({ s, onImSafe }) {
  const [flashing, setFlashing] = useState(false);
  const [safeDone, setSafeDone] = useState(false);

  async function handleSafe() {
    await onImSafe();
    setSafeDone(true);
  }

  return (
    <div className="space-y-5">
      {/* Dribbble-style Hero Pulsing SOS Beacon */}
      <section className="relative overflow-hidden rounded-[2rem] border border-rose-500/30 bg-gradient-to-b from-[#230b14] via-[#130a12] to-[#0b1220] p-6 text-center shadow-[0_24px_70px_rgba(244,63,94,.2)]">
        <div className="inline-flex items-center gap-2 rounded-full border border-rose-400/25 bg-rose-500/15 px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.18em] text-rose-200">
          <Radio size={13} className="animate-pulse" />
          {s.sosTitle}
        </div>
        <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-rose-100/75">
          {s.sosHint}
        </p>

        {/* Central Pulsing Radar Button -> 112 */}
        <div className="relative my-8 flex items-center justify-center">
          <span
            aria-hidden="true"
            className="animate-radar-ring absolute h-44 w-44 rounded-full border-2 border-rose-500/45 bg-rose-500/10"
          />
          <span
            aria-hidden="true"
            className="animate-radar-ring-delayed absolute h-44 w-44 rounded-full border border-rose-400/40 bg-rose-500/10"
          />
          <a
            href="tel:112"
            aria-label={`${s.call} 112 — ${s.n112}`}
            className="relative flex h-40 w-40 flex-col items-center justify-center rounded-full border-4 border-rose-300/60 bg-gradient-to-br from-rose-500 via-red-600 to-rose-700 text-white shadow-[0_0_55px_rgba(244,63,94,.65)] transition active:scale-95"
          >
            <Phone size={28} className="mb-1" />
            <span className="tabular-nums text-4xl font-black tracking-tight leading-none">
              112
            </span>
            <span className="mt-1 text-[10px] font-extrabold uppercase tracking-[0.2em] text-rose-100">
              {s.call} SOS
            </span>
          </a>
        </div>

        {/* Secondary Emergency Helplines */}
        <div className="grid grid-cols-3 gap-2.5">
          {NUMBERS.map((n) => (
            <a
              key={n.num}
              href={`tel:${n.num}`}
              aria-label={`${s.call} ${n.num} — ${s[n.key]}`}
              className={`flex flex-col items-center justify-center rounded-2xl border px-2 py-3 text-center transition hover:brightness-110 active:scale-95 ${n.accent}`}
            >
              <span className="tabular-nums flex items-center gap-1 text-xl font-black text-white">
                <Phone size={14} />
                {n.num}
              </span>
              <span className="mt-0.5 text-[11px] font-semibold leading-tight text-slate-300">
                {s[n.key]}
              </span>
            </a>
          ))}
        </div>
      </section>

      {/* Tactile "I'm Safe" Check-in Card */}
      <section className="rounded-3xl border border-emerald-400/25 bg-gradient-to-r from-emerald-500/15 via-[#0d1d1c] to-[#0b1522] p-4">
        <button
          onClick={handleSafe}
          className="flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-300 px-5 py-4 text-left text-[#041b14] shadow-[0_12px_30px_rgba(16,185,129,.25)] transition hover:brightness-105 active:scale-[.99]"
        >
          <span className="flex items-center gap-3">
            <ShieldCheck size={28} strokeWidth={2.5} />
            <span>
              <span className="block text-xl font-black leading-tight">{s.imSafe}</span>
              <span className="block text-xs font-bold opacity-80">
                1-tap check-in synced to Ward Coordinator
              </span>
            </span>
          </span>
          {safeDone && <CheckCircle2 size={24} className="shrink-0" />}
        </button>

        {safeDone && (
          <p className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-400/25 bg-emerald-400/10 px-3.5 py-2 text-xs font-semibold text-emerald-200">
            <CheckCircle2 size={15} className="shrink-0" />
            {s.imSafeDone}
          </p>
        )}
      </section>

      {/* Visual & Audio Morse SOS Beacon */}
      <section className="rounded-3xl border border-white/[0.09] bg-[#0b1220]/90 p-5 text-white shadow-lg">
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-extrabold uppercase tracking-[0.18em] text-amber-300">
            Optical &amp; Audio Beacon
          </div>
          <span className="font-mono text-sm font-black tracking-[0.25em] text-rose-300">
            · · · — — — · · ·
          </span>
        </div>

        <button
          onClick={() => setFlashing(true)}
          className="mt-3 flex min-h-12 w-full items-center justify-center gap-3 rounded-2xl border border-white/15 bg-white px-4 py-3.5 text-base font-black text-slate-950 transition hover:bg-slate-100 active:scale-[.99]"
        >
          <Flashlight size={20} /> {s.flashSos}
        </button>
        <p className="mt-2.5 text-xs leading-relaxed text-slate-300">{s.flashHint}</p>
        <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-amber-300/90">
          <TriangleAlert size={13} className="shrink-0" /> {s.flashWarning}
        </p>
      </section>

      {flashing && <SosFlasher s={s} onClose={() => setFlashing(false)} />}
    </div>
  );
}
