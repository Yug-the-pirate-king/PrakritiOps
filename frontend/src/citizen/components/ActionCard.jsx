import { useEffect, useState } from 'react'
import { Thermometer, Waves, Wind, Droplets, Volume2, Square, ShieldCheck, CircleAlert } from 'lucide-react'
import { speak, stopSpeaking, isSpeechSupported } from '../lib/speech.js'
import { LANGS } from '../lib/i18n.js'

const HAZARD_ICON = {
  HEATWAVE: Thermometer,
  FLASH_FLOOD: Waves,
  AQI: Wind,
  DROUGHT: Droplets,
}

// High-contrast colours by severity tier (from the ML engine's severity_tier).
const SEVERITY_STYLE = {
  Critical: { card: 'bg-red-600', chip: 'bg-white text-red-700', step: 'bg-red-800/60' },
  High: { card: 'bg-orange-600', chip: 'bg-white text-orange-700', step: 'bg-orange-800/60' },
  Moderate: { card: 'bg-amber-400 text-slate-950', chip: 'bg-slate-950 text-amber-300', step: 'bg-amber-200/70' },
  Low: { card: 'bg-sky-600', chip: 'bg-white text-sky-700', step: 'bg-sky-800/60' },
}

export default function ActionCard({ alert, role, lang, s }) {
  const [speaking, setSpeaking] = useState(false)
  const [voiceNote, setVoiceNote] = useState('')

  const style = SEVERITY_STYLE[alert.severity_tier] || SEVERITY_STYLE.High
  const Icon = HAZARD_ICON[alert.hazard_type] || CircleAlert
  const steps = (role === 'commuter' ? alert.commuter_steps : alert.resident_steps)[lang] || []
  const summary = alert.summary[lang] || alert.summary.en
  const hazardName = s.hazards[alert.hazard_type] || alert.hazard_type
  const isLight = alert.severity_tier === 'Moderate'

  // Stop voice if the card's language/role changes or it unmounts.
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
    <article
      className={`rounded-2xl p-4 shadow-lg ${style.card} ${isLight ? '' : 'text-white'}`}
      aria-label={`${hazardName} — ${s.severity[alert.severity_tier] || alert.severity_tier}`}
    >
      <div className="flex items-start gap-3">
        <div className={`shrink-0 rounded-xl p-2.5 ${isLight ? 'bg-slate-950/10' : 'bg-white/15'}`}>
          <Icon size={32} strokeWidth={2.5} aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-extrabold leading-tight">{hazardName}</h2>
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-black uppercase ${style.chip}`}>
              {s.severity[alert.severity_tier] || alert.severity_tier}
            </span>
          </div>
          <p className="text-xs opacity-80">{alert.ward}</p>
        </div>
      </div>

      <p className="mt-3 text-base font-semibold leading-snug">{summary}</p>

      <p className="mt-3 text-xs font-black uppercase tracking-wider opacity-80">{s.whatToDo}</p>
      <ol className="mt-1.5 space-y-2">
        {steps.map((step, i) => (
          <li key={i} className={`flex gap-3 rounded-xl p-3 ${style.step}`}>
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-base font-black
                ${isLight ? 'bg-slate-950 text-amber-300' : 'bg-white text-slate-900'}`}
            >
              {i + 1}
            </span>
            <span className="text-[17px] font-semibold leading-snug">{step}</span>
          </li>
        ))}
      </ol>

      <div className="mt-4 flex items-center justify-between gap-3">
        <button
          onClick={toggleVoice}
          className={`flex items-center gap-2 rounded-xl px-4 py-3 text-base font-bold active:scale-95 transition
            ${isLight ? 'bg-slate-950 text-white' : 'bg-white text-slate-900'}`}
          aria-pressed={speaking}
        >
          {speaking ? <Square size={20} /> : <Volume2 size={20} />}
          {speaking ? s.stop : s.listen}
        </button>
        <div className="flex items-center gap-1 text-[11px] font-semibold opacity-85 text-right">
          <ShieldCheck size={14} aria-hidden />
          <span>
            {s.approvedBy}
            <br />
            {new Date(alert.approved_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>
      </div>
      {voiceNote && <p className="mt-2 text-xs font-semibold opacity-90">{voiceNote}</p>}
    </article>
  )
}
