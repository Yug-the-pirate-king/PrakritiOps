import { useEffect, useState } from 'react'
import {
  Thermometer,
  Waves,
  Wind,
  Droplets,
  Volume2,
  Square,
  ShieldCheck,
  CircleAlert,
  Clock3,
} from 'lucide-react'
import { speak, stopSpeaking, isSpeechSupported } from '../lib/speech.js'
import { LANGS } from '../lib/i18n.js'

const HAZARD_ICON = {
  HEATWAVE: Thermometer,
  FLASH_FLOOD: Waves,
  AQI: Wind,
  DROUGHT: Droplets,
}

const SEVERITY_STYLE = {
  Critical: {
    accent: 'bg-rose-400',
    badge: 'border-rose-300/20 bg-rose-300/[0.1] text-rose-200',
    icon: 'bg-rose-300/[0.11] text-rose-200',
    step: 'border-rose-200/[0.08]',
  },
  High: {
    accent: 'bg-orange-300',
    badge: 'border-orange-200/20 bg-orange-200/[0.1] text-orange-100',
    icon: 'bg-orange-200/[0.1] text-orange-100',
    step: 'border-orange-200/[0.08]',
  },
  Moderate: {
    accent: 'bg-amber-300',
    badge: 'border-amber-200/20 bg-amber-200/[0.1] text-amber-100',
    icon: 'bg-amber-200/[0.1] text-amber-100',
    step: 'border-amber-200/[0.08]',
  },
  Low: {
    accent: 'bg-emerald-300',
    badge: 'border-emerald-200/20 bg-emerald-200/[0.1] text-emerald-100',
    icon: 'bg-emerald-200/[0.1] text-emerald-100',
    step: 'border-emerald-200/[0.08]',
  },
}

export default function ActionCard({ alert, role, lang, s }) {
  const [speaking, setSpeaking] = useState(false)
  const [voiceNote, setVoiceNote] = useState('')

  const style = SEVERITY_STYLE[alert.severity_tier] || SEVERITY_STYLE.High
  const Icon = HAZARD_ICON[alert.hazard_type] || CircleAlert
  const steps = (role === 'commuter' ? alert.commuter_steps : alert.resident_steps)[lang] || []
  const summary = alert.summary[lang] || alert.summary.en
  const hazardName = s.hazards[alert.hazard_type] || alert.hazard_type
  const approvedTime = new Date(alert.approved_at).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  })

  useEffect(() => {
    stopSpeaking()
    setSpeaking(false)
    setVoiceNote('')
  }, [lang, role])
  useEffect(() => () => stopSpeaking(), [])

  async function toggleVoice() {
    if (speaking) {
      stopSpeaking()
      setSpeaking(false)
      return
    }
    if (!isSpeechSupported()) {
      setVoiceNote(s.voiceUnsupported)
      return
    }
    const cleanSummary = (summary || '')
      .replace(/Draft translation\s*[—-]\s*pending review by a native speaker\.?/gi, '')
      .trim()
    const text = [hazardName + '.', cleanSummary, s.whatToDo + '.', ...steps.map((x, i) => `${i + 1}. ${x}`)].join(' ')
    const speechLang = LANGS.find((l) => l.code === lang)?.speech || 'en-IN'
    setSpeaking(true)
    const res = await speak(text, speechLang, { onEnd: () => setSpeaking(false) })
    setVoiceNote(res.usedFallback ? s.voiceFallback : '')
  }

  return (
    <article className="overflow-hidden rounded-3xl border border-white/[0.09] bg-[#0b1722] shadow-[0_18px_55px_rgba(0,0,0,.22)]">
      <div className={`h-1 ${style.accent}`} />
      <div className="p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${style.icon}`}>
            <Icon size={24} strokeWidth={2.1} aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1 pt-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-extrabold leading-tight text-white">{hazardName}</h2>
              <span className={`rounded-full border px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide ${style.badge}`}>
                {s.severity[alert.severity_tier] || alert.severity_tier}
              </span>
            </div>
            <p className="mt-1 text-sm font-medium text-slate-400">{alert.ward}</p>
          </div>
        </div>

        <p className="mt-4 rounded-2xl border border-white/[0.06] bg-white/[0.035] px-4 py-3 text-[15px] font-medium leading-relaxed text-slate-100">
          {summary}
        </p>

        <div className="mt-4 flex items-center justify-between gap-3">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-slate-400">{s.whatToDo}</p>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-200/80">
            <ShieldCheck size={13} aria-hidden="true" />
            {s.approvedBy}
          </span>
        </div>

        <ol className="mt-2.5 space-y-2">
          {steps.map((step, index) => (
            <li
              key={index}
              className={`flex items-start gap-3 rounded-2xl border bg-white/[0.025] p-3.5 ${style.step}`}
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/[0.08] text-sm font-extrabold text-white">
                {index + 1}
              </span>
              <span className="pt-0.5 text-[15px] font-medium leading-relaxed text-slate-100">{step}</span>
            </li>
          ))}
        </ol>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] pt-4">
          <button
            type="button"
            onClick={toggleVoice}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-200 px-4 py-2.5 text-sm font-extrabold text-[#092019] transition hover:bg-emerald-100 active:scale-[.98]"
            aria-pressed={speaking}
          >
            {speaking ? <Square size={17} /> : <Volume2 size={18} />}
            {speaking ? s.stop : s.listen}
          </button>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400">
            <Clock3 size={14} aria-hidden="true" />
            {approvedTime}
          </span>
        </div>
        {voiceNote && <p className="mt-3 text-xs font-semibold text-amber-200">{voiceNote}</p>}
      </div>
    </article>
  )
}
