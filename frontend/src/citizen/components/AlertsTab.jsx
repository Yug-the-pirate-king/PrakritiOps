import { MapPin, Navigation, CircleAlert } from 'lucide-react'
import ActionCard from './ActionCard.jsx'

const SEVERITY_RANK = { Critical: 0, High: 1, Moderate: 2, Low: 3 }
const SHELTER_EMOJI = { COOLING: '❄️', SHELTER: '🏫', HOSPITAL: '🏥', WATER: '💧' }

export default function AlertsTab({ s, alerts, shelters, role, lang, region, isDemo, online, loading }) {
  const visible = alerts
    .filter((a) => a.region === region)
    .sort(
      (a, b) =>
        (SEVERITY_RANK[a.severity_tier] ?? 9) - (SEVERITY_RANK[b.severity_tier] ?? 9) ||
        new Date(b.approved_at) - new Date(a.approved_at),
    )
  const places = shelters.filter((p) => p.region === region)

  return (
    <div className="space-y-4">
      {isDemo && (
        <div className="flex items-center gap-2 rounded-xl bg-slate-800 px-3 py-2 text-xs text-slate-300">
          <CircleAlert size={14} /> {s.demoData}
        </div>
      )}

      {loading && !visible.length ? (
        <div className="space-y-3" aria-busy="true">
          {[0, 1].map((i) => (
            <div key={i} className="h-56 animate-pulse rounded-2xl bg-slate-800" />
          ))}
        </div>
      ) : visible.length ? (
        visible.map((a) => <ActionCard key={a.thread_id} alert={a} role={role} lang={lang} s={s} />)
      ) : (
        <p className="rounded-2xl bg-slate-800 p-5 text-center text-base text-slate-200">{s.noAlerts}</p>
      )}

      {places.length > 0 && (
        <section className="rounded-2xl bg-slate-900 p-4 ring-1 ring-slate-800">
          <h3 className="mb-3 flex items-center gap-2 text-base font-bold text-white">
            <MapPin size={18} /> {s.shelters}
          </h3>
          <ul className="space-y-2">
            {places.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 rounded-xl bg-slate-800 px-3 py-3">
                <span className="text-[15px] font-semibold text-slate-100">
                  <span className="mr-2" aria-hidden>
                    {SHELTER_EMOJI[p.type] || '📍'}
                  </span>
                  {(lang === 'hi' && p.name_hi) || (lang === 'mr' && p.name_mr) || p.name}
                </span>
                {online && p.lat != null && (
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex shrink-0 items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900"
                  >
                    <Navigation size={14} /> {s.openMap}
                  </a>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
