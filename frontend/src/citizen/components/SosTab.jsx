import { useEffect, useRef, useState } from 'react'
import { Phone, Flashlight, ShieldCheck, TriangleAlert } from 'lucide-react'

const NUMBERS = [
  { num: '112', key: 'n112', big: true },
  { num: '108', key: 'n108' },
  { num: '1078', key: 'n1078' },
  { num: '101', key: 'n101' },
]

// Morse SOS: · · ·  — — —  · · ·   (1 unit = 300 ms -> under 3 flashes/sec)
const UNIT = 300
function sosPattern() {
  const seq = [] // [isOn, units]
  const letter = (marks) =>
    marks.forEach((m, i) => {
      seq.push([true, m === '.' ? 1 : 3])
      if (i < marks.length - 1) seq.push([false, 1])
    })
  letter(['.', '.', '.'])
  seq.push([false, 3])
  letter(['-', '-', '-'])
  seq.push([false, 3])
  letter(['.', '.', '.'])
  seq.push([false, 7]) // word gap before repeating
  return seq
}

function SosFlasher({ s, onClose }) {
  const [on, setOn] = useState(false)
  const audioRef = useRef(null)

  useEffect(() => {
    let cancelled = false
    let timer
    let wakeLock
    const seq = sosPattern()

    // Keep the screen awake while signalling (if supported).
    navigator.wakeLock?.request?.('screen').then((w) => (wakeLock = w)).catch(() => {})

    // Beep through Web Audio (no files, works offline).
    let ctx, osc, gain
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)()
      osc = ctx.createOscillator()
      gain = ctx.createGain()
      osc.frequency.value = 880
      gain.gain.value = 0
      osc.connect(gain).connect(ctx.destination)
      osc.start()
      audioRef.current = ctx
    } catch {
      /* audio not available */
    }

    let i = 0
    const step = () => {
      if (cancelled) return
      const [isOn, units] = seq[i % seq.length]
      setOn(isOn)
      if (gain) gain.gain.value = isOn ? 0.25 : 0
      if (isOn && navigator.vibrate) navigator.vibrate(units * UNIT)
      i++
      timer = setTimeout(step, units * UNIT)
    }
    step()

    return () => {
      cancelled = true
      clearTimeout(timer)
      navigator.vibrate?.(0)
      try {
        osc?.stop()
        ctx?.close()
      } catch {
        /* ignore */
      }
      wakeLock?.release?.().catch(() => {})
    }
  }, [])

  return (
    <button
      onClick={onClose}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-end pb-16 transition-none ${on ? 'bg-white' : 'bg-black'}`}
      aria-label={s.stopSignal}
    >
      <span className={`text-6xl font-black tracking-[0.3em] ${on ? 'text-black' : 'text-white/40'}`}>SOS</span>
      <span className={`mt-4 rounded-full px-5 py-2 text-lg font-bold ${on ? 'bg-black text-white' : 'bg-white/15 text-white'}`}>
        {s.stopSignal}
      </span>
    </button>
  )
}

export default function SosTab({ s, onImSafe }) {
  const [flashing, setFlashing] = useState(false)
  const [safeDone, setSafeDone] = useState(false)

  async function handleSafe() {
    await onImSafe()
    setSafeDone(true)
  }

  return (
    <div className="space-y-4">
      <section className="rounded-2xl bg-red-700 p-4 text-white">
        <h2 className="text-lg font-extrabold">{s.sosTitle}</h2>
        <p className="mt-1 text-sm opacity-90">{s.sosHint}</p>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {NUMBERS.map((n) =>
            n.big ? (
              <a
                key={n.num}
                href={`tel:${n.num}`}
                className="col-span-3 flex items-center gap-3 rounded-xl bg-white px-4 py-4 text-red-700 active:scale-95 transition"
              >
                <Phone size={30} />
                <span className="flex flex-col leading-tight">
                  <span className="text-4xl font-black">{n.num}</span>
                  <span className="text-xs font-semibold text-slate-700">{s[n.key]}</span>
                </span>
                <span className="ml-auto rounded-lg bg-red-700 px-3 py-2 text-sm font-black text-white">{s.call}</span>
              </a>
            ) : (
              <a
                key={n.num}
                href={`tel:${n.num}`}
                aria-label={`${s.call} ${n.num} — ${s[n.key]}`}
                className="flex flex-col items-center justify-center gap-0.5 rounded-xl bg-white px-1 py-3 text-center text-red-700 active:scale-95 transition"
              >
                <span className="flex items-center gap-1 text-2xl font-black">
                  <Phone size={16} />
                  {n.num}
                </span>
                <span className="text-[11px] font-semibold leading-tight text-slate-700">{s[n.key]}</span>
              </a>
            ),
          )}
        </div>
      </section>

      <button
        onClick={handleSafe}
        className="flex w-full items-center justify-center gap-3 rounded-2xl bg-emerald-600 px-4 py-5 text-2xl font-black text-white active:scale-95 transition"
      >
        <ShieldCheck size={30} /> {s.imSafe}
      </button>
      {safeDone && <p className="rounded-xl bg-emerald-900/60 px-3 py-2 text-sm text-emerald-100">{s.imSafeDone}</p>}

      <section className="rounded-2xl bg-slate-900 p-4 ring-1 ring-slate-800 text-white">
        <button
          onClick={() => setFlashing(true)}
          className="flex w-full items-center justify-center gap-3 rounded-xl bg-white px-4 py-4 text-lg font-black text-slate-900 active:scale-95 transition"
        >
          <Flashlight size={24} /> {s.flashSos}
        </button>
        <p className="mt-2 text-sm text-slate-300">{s.flashHint}</p>
        <p className="mt-1 flex items-center gap-1.5 text-xs text-amber-300">
          <TriangleAlert size={14} /> {s.flashWarning}
        </p>
      </section>

      {flashing && <SosFlasher s={s} onClose={() => setFlashing(false)} />}
    </div>
  )
}
