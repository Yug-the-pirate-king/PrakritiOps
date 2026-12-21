import { useEffect, useState } from 'react';
import {
  Activity,
  Square,
  Thermometer,
  Droplets,
  Volume2,
  Wind,
  Waves,
  CircleAlert,
  ShieldCheck,
} from 'lucide-react';
import { speak, stopSpeaking, isSpeechSupported } from '../lib/speech.js';
import { LANGS } from '../lib/i18n.js';

const HAZARD_ICON = {
  HEATWAVE: Thermometer,
  FLASH_FLOOD: Waves,
  AQI: Wind,
  DROUGHT: Droplets,
};

const SEVERITY_STYLE = {
  Critical: {
    card: 'border-rose-200 bg-white',
    header: 'bg-rose-50 border-rose-100',
    chip: 'bg-rose-600 text-white',
    stepNum: 'bg-rose-600 text-white',
    iconBg: 'bg-rose-100 text-rose-600',
  },
  High: {
    card: 'border-amber-200 bg-white',
    header: 'bg-amber-50 border-amber-100',
    chip: 'bg-amber-700 text-white',
    stepNum: 'bg-amber-700 text-white',
    iconBg: 'bg-amber-100 text-amber-800',
  },
  Moderate: {
    card: 'border-sky-200 bg-white',
    header: 'bg-sky-50 border-sky-100',
    chip: 'bg-sky-700 text-white',
    stepNum: 'bg-sky-700 text-white',
    iconBg: 'bg-sky-100 text-sky-800',
  },
  Low: {
    card: 'border-emerald-200 bg-white',
    header: 'bg-emerald-50 border-emerald-100',
    chip: 'bg-emerald-700 text-white',
    stepNum: 'bg-emerald-700 text-white',
    iconBg: 'bg-emerald-100 text-emerald-800',
  },
};

export default function ActionCard({ alert, role, lang, s }) {
  const [speaking, setSpeaking] = useState(false);
  const [voiceNote, setVoiceNote] = useState('');

  const style = SEVERITY_STYLE[alert.severity_tier] || SEVERITY_STYLE.High;
  const Icon = HAZARD_ICON[alert.hazard_type] || CircleAlert;
  const steps = (role === 'commuter' ? alert.commuter_steps : alert.resident_steps)[lang] || [];
  const summary = alert.summary[lang] || alert.summary.en;
  const hazardName = s.hazards[alert.hazard_type] || alert.hazard_type;

  useEffect(() => {
    stopSpeaking();
    setSpeaking(false);
    setVoiceNote('');
  }, [lang, role]);
  useEffect(() => () => stopSpeaking(), []);

  async function toggleVoice() {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    if (!isSpeechSupported()) {
      setVoiceNote(s.voiceUnsupported);
      return;
    }
    const cleanSummary = (summary || '')
      .replace(/Draft translation\s*[—-]\s*pending review by a native speaker\.?/gi, '')
      .trim();
    const text = [
      hazardName + '.',
      cleanSummary,
      s.whatToDo + '.',
      ...steps.map((x, i) => `${i + 1}. ${x}`),
    ].join(' ');
    const speechLang = LANGS.find((l) => l.code === lang)?.speech || 'en-IN';
    setSpeaking(true);
    const res = await speak(text, speechLang, { onEnd: () => setSpeaking(false) });
    setVoiceNote(res.usedFallback ? s.voiceFallback : '');
  }

  return (
    <article
      className={`overflow-hidden rounded-3xl border shadow-sm ${style.card}`}
      aria-label={`${hazardName} — ${s.severity[alert.severity_tier] || alert.severity_tier}`}
    >
      <div className={`border-b px-4 py-3.5 ${style.header}`}>
        <div className="flex items-start gap-3">
          <div className={`shrink-0 rounded-2xl p-2.5 ${style.iconBg}`}>
            <Icon size={22} strokeWidth={2.4} aria-hidden />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-extrabold leading-tight text-slate-900">
                {hazardName}
              </h2>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${style.chip}`}
              >
                {s.severity[alert.severity_tier] || alert.severity_tier}
              </span>
            </div>
            <p className="mt-0.5 text-xs font-medium text-slate-600">{alert.ward}</p>
          </div>
        </div>
      </div>

      <div className="p-4">
        <p className="text-sm font-semibold leading-snug text-slate-800">{summary}</p>

        <p className="mt-3 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
          {s.whatToDo}
        </p>
        <ol className="mt-2 space-y-2">
          {steps.map((step, i) => (
            <li
              key={i}
              className="flex items-start gap-3 rounded-2xl border border-slate-100 bg-slate-50 p-3"
            >
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-black ${style.stepNum}`}
              >
                {i + 1}
              </span>
              <span className="text-sm font-semibold leading-snug text-slate-800">{step}</span>
            </li>
          ))}
        </ol>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={toggleVoice}
            className={`inline-flex min-h-11 items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition active:scale-95 ${
              speaking
                ? 'bg-[#D92D20] text-white'
                : 'bg-slate-900 text-white hover:bg-slate-800'
            }`}
            aria-pressed={speaking}
          >
            {speaking ? <Square size={14} aria-hidden="true" /> : <Volume2 size={15} aria-hidden="true" />}
            {speaking ? s.stop : s.listen}
          </button>
          <div className="flex items-center gap-1.5 text-right text-xs font-semibold text-emerald-800">
            <ShieldCheck size={14} aria-hidden="true" />
            <span>
              {s.approvedBy} ·{' '}
              {new Date(alert.approved_at).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          </div>
        </div>
        {voiceNote && (
          <p role="status" aria-live="polite" className="mt-2 text-xs font-semibold text-slate-700">
            {voiceNote}
          </p>
        )}
      </div>
    </article>
  );
}
