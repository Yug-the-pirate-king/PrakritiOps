import { useState } from 'react'
import { MapPin, Send, Clock, Check, RefreshCw } from 'lucide-react'

const TYPES = ['ROAD_FLOODED', 'UNDERPASS_FLOODED', 'TREE_FALLEN', 'HEAT_ILLNESS', 'WATER_SHORTAGE', 'SMOKE_FIRE']
const TYPE_EMOJI = {
  ROAD_FLOODED: '🌊',
  UNDERPASS_FLOODED: '🚧',
  TREE_FALLEN: '🌳',
  HEAT_ILLNESS: '🥵',
  WATER_SHORTAGE: '🚱',
  SMOKE_FIRE: '🔥',
  IM_SAFE: '✅',
}

export default function ReportTab({ s, lang, role, region, defaultWard, queue, online }) {
  const { reports, pending, addReport, syncNow } = queue
  const [type, setType] = useState('ROAD_FLOODED')
  const [ward, setWard] = useState(defaultWard || '')
  const [note, setNote] = useState('')
  const [loc, setLoc] = useState(null) // {lat,lng} | 'error' | 'loading'
  const [saved, setSaved] = useState(false)

  function getLocation() {
    if (!navigator.geolocation) return setLoc('error')
    setLoc('loading')
    // GPS works without mobile data.
    navigator.geolocation.getCurrentPosition(
      (p) => setLoc({ lat: +p.coords.latitude.toFixed(5), lng: +p.coords.longitude.toFixed(5) }),
      () => setLoc('error'),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    )
  }

  async function submit(e) {
    e.preventDefault()
    await addReport({
      type,
      region,
      ward: ward.trim(),
      note: note.trim(),
      lat: loc && typeof loc === 'object' ? loc.lat : null,
      lng: loc && typeof loc === 'object' ? loc.lng : null,
      role,
      language: lang,
    })
    setNote('')
    setSaved(true)
    setTimeout(() => setSaved(false), 3000)
  }

  return (
    <div className="space-y-4">
      <form onSubmit={submit} className="space-y-4 rounded-2xl bg-slate-900 p-4 ring-1 ring-slate-800 text-white">
        <div>
          <h2 className="text-lg font-extrabold">{s.reportTitle}</h2>
          <p className="text-sm text-slate-400">{s.reportHint}</p>
        </div>

        <fieldset>
          <legend className="mb-2 text-sm font-bold text-slate-200">{s.hazardType}</legend>
          <div className="grid grid-cols-2 gap-2">
            {TYPES.map((tp) => (
              <button
                type="button"
                key={tp}
                onClick={() => setType(tp)}
                aria-pressed={type === tp}
                className={`flex items-center gap-2 rounded-xl px-3 py-3 text-left text-sm font-semibold transition
                  ${type === tp ? 'bg-white text-slate-900 ring-2 ring-orange-400' : 'bg-slate-800 text-slate-200'}`}
              >
                <span className="text-xl" aria-hidden>
                  {TYPE_EMOJI[tp]}
                </span>
                {s.types[tp]}
              </button>
            ))}
          </div>
        </fieldset>

        <label className="block">
          <span className="mb-1 block text-sm font-bold text-slate-200">{s.ward}</span>
          <input
            value={ward}
            onChange={(e) => setWard(e.target.value)}
            className="w-full rounded-xl bg-slate-800 px-3 py-3 text-base text-white outline-none focus:ring-2 focus:ring-white/40"
          />
        </label>

        <label className="block">
          <span className="mb-1 block text-sm font-bold text-slate-200">{s.note}</span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            placeholder={s.notePlaceholder}
            className="w-full rounded-xl bg-slate-800 px-3 py-3 text-base text-white placeholder:text-slate-500 outline-none focus:ring-2 focus:ring-white/40"
          />
        </label>

        <button
          type="button"
          onClick={getLocation}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-800 px-3 py-3 text-sm font-bold text-slate-100"
        >
          <MapPin size={18} />
          {loc && typeof loc === 'object'
            ? `${s.locationAdded} (${loc.lat}, ${loc.lng})`
            : loc === 'error'
              ? s.locationFailed
              : loc === 'loading'
                ? '…'
                : s.addLocation}
        </button>

        <button
          type="submit"
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 py-4 text-lg font-black text-white active:scale-95 transition"
        >
          <Send size={20} /> {s.submit}
        </button>
        {saved && <p className="rounded-xl bg-emerald-900/60 px-3 py-2 text-sm text-emerald-100">✓ {s.saved}</p>}
      </form>

      <section className="rounded-2xl bg-slate-900 p-4 ring-1 ring-slate-800 text-white">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="text-base font-bold">{s.myReports}</h3>
          {pending > 0 && online && (
            <button onClick={syncNow} className="flex items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900">
              <RefreshCw size={14} /> {s.syncNow}
            </button>
          )}
        </div>
        {pending > 0 && <p className="mb-2 rounded-lg bg-amber-500/15 px-3 py-2 text-sm text-amber-200">{s.pendingCount(pending)}</p>}
        <ul className="space-y-2">
          {reports.slice(0, 10).map((r) => (
            <li key={r.localId} className="flex items-center justify-between gap-3 rounded-xl bg-slate-800 px-3 py-2.5">
              <span className="min-w-0 text-sm">
                <span className="mr-1.5" aria-hidden>
                  {TYPE_EMOJI[r.type] || '📍'}
                </span>
                <span className="font-semibold">{s.types[r.type] || r.type}</span>
                <span className="block truncate text-xs text-slate-400">
                  {r.ward} · {new Date(r.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </span>
              {r.status === 'SENT' ? (
                <span className="flex shrink-0 items-center gap-1 text-xs font-bold text-emerald-300">
                  <Check size={14} /> {s.sent}
                </span>
              ) : (
                <span className="flex shrink-0 items-center gap-1 text-xs font-bold text-amber-300">
                  <Clock size={14} /> {s.queued}
                </span>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
