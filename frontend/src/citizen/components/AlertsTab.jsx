import { CircleAlert, MapPin, Navigation, Phone, RefreshCw, ShieldCheck, Sun } from 'lucide-react'
import ActionCard from './ActionCard.jsx'

const SEVERITY_RANK = { Critical: 0, High: 1, Moderate: 2, Low: 3 }
const SHELTER_MARK = { COOLING: 'C', SHELTER: 'S', HOSPITAL: 'H', WATER: 'W' }

export default function AlertsTab({ s, alerts, shelters, role, lang, region, isDemo, online, loading, dailyStatus, refreshingDaily, onRefreshDaily }) {
  const visible = alerts
    .filter((alert) => alert.region === region)
    .sort(
      (a, b) =>
        (SEVERITY_RANK[a.severity_tier] ?? 9) - (SEVERITY_RANK[b.severity_tier] ?? 9) ||
        new Date(b.approved_at) - new Date(a.approved_at),
    )
  const places = shelters.filter((place) => place.region === region)

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(290px,.75fr)]">
      <div className="space-y-4">
        {dailyStatus && (
          <section className="rounded-3xl border border-sky-300/20 bg-gradient-to-br from-sky-400/[0.09] via-[#0c1a25] to-[#0b1621] p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-sky-300/[0.14] text-sky-200">
                  <Sun size={19} />
                </span>
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-sky-200/80">
                    {s.everydayTitle}
                  </p>
                  <h2 className="mt-0.5 text-base font-bold text-white">{dailyStatus.ward}</h2>
                  <p className="text-xs text-slate-400">{s.everydaySub}</p>
                </div>
              </div>

              {online && onRefreshDaily && (
                <button
                  type="button"
                  disabled={refreshingDaily}
                  onClick={onRefreshDaily}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200/20 bg-sky-200/[0.08] px-3 py-1.5 text-xs font-bold text-sky-100 transition hover:bg-sky-200/[0.15] disabled:opacity-50"
                >
                  <RefreshCw size={13} className={refreshingDaily ? 'animate-spin' : ''} />
                  {s.refreshLive}
                </button>
              )}
            </div>

            <div className="mt-3 grid grid-cols-4 gap-2 text-center">
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] px-2 py-2">
                <div className="text-[10px] font-semibold text-slate-400">Temp</div>
                <div className="text-sm font-extrabold text-white">{dailyStatus.temp_c}°C</div>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] px-2 py-2">
                <div className="text-[10px] font-semibold text-slate-400">RH</div>
                <div className="text-sm font-extrabold text-white">{dailyStatus.humidity_pct}%</div>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] px-2 py-2">
                <div className="text-[10px] font-semibold text-slate-400">AQI</div>
                <div className="text-sm font-extrabold text-amber-200">{Math.round(dailyStatus.aqi)}</div>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] px-2 py-2">
                <div className="text-[10px] font-semibold text-slate-400">Risk</div>
                <div className="text-sm font-extrabold text-emerald-200">{dailyStatus.risk_score}/100</div>
              </div>
            </div>

            <div className="mt-3 rounded-2xl border border-white/[0.07] bg-white/[0.035] p-3 text-sm font-semibold leading-snug text-slate-100">
              {role === 'commuter'
                ? (lang === 'hi' ? dailyStatus.commuter_tip_hi : lang === 'mr' ? dailyStatus.commuter_tip_mr : dailyStatus.commuter_tip_en)
                : (lang === 'hi' ? dailyStatus.resident_tip_hi : lang === 'mr' ? dailyStatus.resident_tip_mr : dailyStatus.resident_tip_en)}
            </div>
          </section>
        )}

        {isDemo && (
          <div className="flex items-start gap-3 rounded-2xl border border-amber-300/20 bg-amber-300/[0.07] px-4 py-3 text-sm text-amber-100">
            <CircleAlert className="mt-0.5 shrink-0 text-amber-300" size={17} />
            <div>
              <p className="font-semibold">{s.demoData}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-amber-100/65">
                {s.demoDisclaimer}
              </p>
            </div>
          </div>
        )}

        {loading && !visible.length ? (
          <div className="space-y-3" aria-busy="true" aria-label="Loading alerts">
            {[0, 1].map((item) => (
              <div key={item} className="h-64 animate-pulse rounded-3xl border border-white/[0.06] bg-white/[0.035]" />
            ))}
          </div>
        ) : visible.length ? (
          <div className="space-y-4">
            <div className="flex items-end justify-between gap-3 px-1">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-300/75">
                  {region === 'MUMBAI' ? s.mumbai : region === 'DELHI' ? s.delhi : s.maharashtra}
                </p>
                <h2 className="mt-1 text-xl font-bold text-white">{s.tabAlerts}</h2>
              </div>
              <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs font-semibold text-slate-300">
                {s.alertCount(visible.length)}
              </span>
            </div>
            {visible.map((alert) => (
              <ActionCard key={alert.thread_id} alert={alert} role={role} lang={lang} s={s} />
            ))}
          </div>
        ) : (
          <section className="relative overflow-hidden rounded-3xl border border-emerald-300/15 bg-gradient-to-br from-emerald-300/[0.08] via-[#0c1a25] to-[#0b1621] p-6 sm:p-8">
            <div className="absolute -right-10 -top-16 h-52 w-52 rounded-full bg-emerald-300/[0.06] blur-3xl" />
            <div className="relative flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-emerald-200/15 bg-emerald-200/[0.08] text-emerald-200">
                <ShieldCheck size={24} />
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-200/75">
                  {s.areaStatus}
                </p>
                <h2 className="mt-1 text-lg font-bold leading-snug text-white">{s.allClear}</h2>
                <p className="mt-2 max-w-lg text-sm leading-relaxed text-slate-400">
                  {s.allClearHint}
                </p>
              </div>
            </div>
          </section>
        )}
      </div>

      <aside className="space-y-4 lg:sticky lg:top-28">
        <section className="rounded-3xl border border-white/[0.08] bg-[#0b1722]/90 p-4 shadow-[0_16px_50px_rgba(0,0,0,.16)] sm:p-5">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-sky-300/[0.1] text-sky-200">
                <MapPin size={19} />
              </div>
              <div>
                <h2 className="text-base font-bold text-white">{s.shelters}</h2>
                <p className="mt-0.5 text-xs text-slate-400">{s.safePlacesHint}</p>
              </div>
            </div>
            {places.length > 0 && (
              <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-bold text-slate-300">
                {places.length}
              </span>
            )}
          </div>

          {places.length ? (
            <ul className="space-y-2">
              {places.map((place) => (
                <li
                  key={place.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.025] p-3 transition hover:border-white/[0.12] hover:bg-white/[0.045]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-700/60 text-xs font-black text-slate-200">
                      {SHELTER_MARK[place.type] || '•'}
                    </span>
                    <span className="min-w-0 text-sm font-semibold leading-snug text-slate-100">
                      {(lang === 'hi' && place.name_hi) || (lang === 'mr' && place.name_mr) || place.name}
                    </span>
                  </div>
                  {online && place.lat != null && (
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lng}`}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`${s.openMap}: ${place.name}`}
                      className="flex min-h-9 shrink-0 items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.06] px-2.5 text-xs font-bold text-slate-200 transition hover:bg-white/[0.12]"
                    >
                      <Navigation size={14} />
                      <span className="hidden sm:inline">{s.openMap}</span>
                    </a>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-2xl border border-dashed border-white/10 px-4 py-6 text-center text-sm text-slate-400">
              {s.noSafePlaces}
            </p>
          )}
        </section>

        <section className="rounded-3xl border border-rose-300/15 bg-rose-400/[0.055] p-4 sm:p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-rose-300/10 text-rose-200">
              <Phone size={18} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">{s.n112}</h2>
              <p className="mt-0.5 text-xs text-slate-400">{s.sosHint}</p>
            </div>
          </div>
          <a
            href="tel:112"
            className="mt-4 flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-rose-300 px-4 py-3 text-sm font-extrabold text-[#271019] transition hover:bg-rose-200 active:scale-[.99]"
          >
            <Phone size={17} />
            {s.call} 112
          </a>
        </section>
      </aside>
    </div>
  )
}
