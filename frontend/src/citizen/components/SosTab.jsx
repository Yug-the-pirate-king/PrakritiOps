import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Flashlight, Phone, Radio, ShieldCheck, TriangleAlert } from 'lucide-react';

const NUMBERS = [
  { num: '108', key: 'n108', style: 'border-rose-200 bg-rose-50 text-rose-700' },
  { num: '1078', key: 'n1078', style: 'border-amber-200 bg-amber-50 text-amber-800' },
  { num: '101', key: 'n101', style: 'border-sky-200 bg-sky-50 text-sky-800' },
];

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

export function SosFlasher({ s, onClose }) {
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
      /* ignore */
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
      className={`fixed inset-0 z-[1000] flex flex-col items-center justify-end pb-16 transition-none ${
        on ? 'bg-white' : 'bg-black'
      }`}
      aria-label={s.stopSignal}
    >
      <span className={`text-6xl font-black tracking-[0.3em] ${on ? 'text-black' : 'text-white/40'}`}>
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
    <div className="space-y-4">
      {/* Pulsing Crimson SOS Radar Hero */}
      <section className="rounded-3xl border border-rose-200 bg-gradient-to-b from-rose-50 to-white p-5 text-center shadow-sm">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-rose-700">
          <Radio size={12} className="animate-pulse" />
          {s.sosTitle}
        </div>
        <p className="mx-auto mt-1.5 max-w-sm text-xs text-slate-600">{s.sosHint}</p>

        <div className="relative my-6 flex items-center justify-center">
          <span
            aria-hidden="true"
            className="animate-radar-ring absolute h-36 w-36 rounded-full border-2 border-rose-400/50 bg-rose-500/10"
          />
          <span
            aria-hidden="true"
            className="animate-radar-ring-delayed absolute h-36 w-36 rounded-full border border-rose-300/50 bg-rose-500/10"
          />
          <a
            href="tel:112"
            aria-label={`${s.call} 112 — ${s.n112}`}
            className="relative flex h-32 w-32 flex-col items-center justify-center rounded-full border-4 border-white bg-[#FF3B30] text-white shadow-xl shadow-red-500/40 transition active:scale-95"
          >
            <Phone size={22} className="mb-0.5" />
            <span className="tabular-nums text-3xl font-black leading-none">112</span>
            <span className="mt-1 text-[10px] font-extrabold uppercase tracking-widest text-rose-100">
              {s.call} SOS
            </span>
          </a>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {NUMBERS.map((n) => (
            <a
              key={n.num}
              href={`tel:${n.num}`}
              aria-label={`${s.call} ${n.num} — ${s[n.key]}`}
              className={`flex flex-col items-center justify-center rounded-2xl border px-2 py-2.5 text-center transition active:scale-95 ${n.style}`}
            >
              <span className="tabular-nums flex items-center gap-1 text-lg font-black">
                <Phone size={13} />
                {n.num}
              </span>
              <span className="mt-0.5 text-[10px] font-bold leading-tight opacity-85">
                {s[n.key]}
              </span>
            </a>
          ))}
        </div>
      </section>

      <button
        onClick={handleSafe}
        className="flex min-h-12 w-full items-center justify-center gap-2.5 rounded-2xl bg-emerald-600 px-4 py-3.5 text-base font-black text-white shadow-md shadow-emerald-600/20 transition hover:bg-emerald-700 active:scale-[.99]"
      >
        <ShieldCheck size={20} /> {s.imSafe}
      </button>
      {safeDone && (
        <p className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
          <CheckCircle2 size={15} />
          {s.imSafeDone}
        </p>
      )}

      <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between text-xs font-bold text-slate-700">
          <span>Visual &amp; Audio Beacon</span>
          <span className="font-mono font-black tracking-widest text-rose-600">
            · · · — — — · · ·
          </span>
        </div>
        <button
          onClick={() => setFlashing(true)}
          className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 px-4 py-3 text-sm font-extrabold text-white transition hover:bg-slate-800 active:scale-95"
        >
          <Flashlight size={18} /> {s.flashSos}
        </button>
        <p className="mt-2 text-xs text-slate-600">{s.flashHint}</p>
        <p className="mt-1 flex items-center gap-1 text-[11px] text-amber-700">
          <TriangleAlert size={12} /> {s.flashWarning}
        </p>
      </section>

      {flashing && <SosFlasher s={s} onClose={() => setFlashing(false)} />}
    </div>
  );
}
