import {
  Activity,
  CircleAlert,
  Droplets,
  MapPin,
  Navigation,
  Phone,
  RefreshCw,
  ShieldCheck,
  Sun,
  Thermometer,
  Wind,
} from 'lucide-react';
import ActionCard from './ActionCard.jsx';

const SEVERITY_RANK = { Critical: 0, High: 1, Moderate: 2, Low: 3 };
const SHELTER_MARK = { COOLING: 'C', SHELTER: 'S', HOSPITAL: 'H', WATER: 'W' };

function RiskGauge({ score = 0 }) {
  const clamped = Math.max(0, Math.min(100, Number(score) || 0));
  const r = 22;
  const circ = 2 * Math.PI * r;
  const offset = circ - (clamped / 100) * circ;
  const stroke = clamped >= 75 ? '#ef4444' : clamped >= 50 ? '#f59e0b' : '#10b981';

  return (
    <div
      role="img"
      aria-label={`Ward risk score ${clamped} out of 100`}
      className="relative flex h-14 w-14 shrink-0 items-center justify-center"
    >
      <svg className="h-14 w-14 -rotate-90" viewBox="0 0 56 56" aria-hidden="true">
        <circle cx="28" cy="28" r={r} fill="none" stroke="#e2e8f0" strokeWidth="5.5" />
        <circle
          cx="28"
          cy="28"
          r={r}
          fill="none"
          stroke={stroke}
          strokeWidth="5.5"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="absolute text-center">
        <div className="tabular-nums text-xs font-black leading-none text-slate-900">
          {clamped}
        </div>
        <div className="text-[10px] font-bold uppercase text-slate-700">Risk</div>
      </div>
    </div>
  );
}

export default function AlertsTab({
  s,
  alerts,
  shelters,
  role,
  lang,
  region,
  isDemo,
  online,
  loading,
  dailyStatus,
  refreshingDaily,
  onRefreshDaily,
  showSheltersOnly = false,
}) {
  const visible = alerts
    .filter((alert) => alert.region === region)
    .sort(
      (a, b) =>
        (SEVERITY_RANK[a.severity_tier] ?? 9) - (SEVERITY_RANK[b.severity_tier] ?? 9) ||
        new Date(b.approved_at) - new Date(a.approved_at),
    );
  const places = shelters.filter((place) => place.region === region);

  if (showSheltersOnly) {
    return (
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">{s.shelters}</h2>
            <p className="text-xs text-slate-500">{s.safePlacesHint}</p>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">
            {places.length}
          </span>
        </div>

        {places.length ? (
          <ul className="space-y-2">
            {places.map((place) => (
              <li
                key={place.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-xs font-black text-white">
                    {SHELTER_MARK[place.type] || '•'}
                  </span>
                  <span className="min-w-0 text-sm font-semibold leading-snug text-slate-800">
                    {(lang === 'hi' && place.name_hi) ||
                      (lang === 'mr' && place.name_mr) ||
                      place.name}
                  </span>
                </div>
                {online && place.lat != null && (
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lng}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-800 shadow-xs hover:bg-slate-100"
                  >
                    <Navigation size={13} aria-hidden="true" />
                    {s.openMap}
                  </a>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-2xl border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-500">
            {s.noSafePlaces}
          </p>
        )}
      </section>
    );
  }

  return (
    <div className="space-y-4">
      {dailyStatus && (
        <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <RiskGauge score={dailyStatus.risk_score} />
              <div>
                <div className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-[0.14em] text-blue-600">
                  <Sun size={12} />
                  {s.everydayTitle}
                </div>
                <h2 className="text-sm font-extrabold text-slate-900">{dailyStatus.ward}</h2>
                <p className="text-[11px] text-slate-600">{s.everydaySub}</p>
              </div>
            </div>

            {online && onRefreshDaily && (
              <button
                type="button"
                disabled={refreshingDaily}
                onClick={onRefreshDaily}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-100 disabled:opacity-50"
              >
                <RefreshCw size={12} className={refreshingDaily ? 'animate-spin' : ''} aria-hidden="true" />
                {s.refreshLive}
              </button>
            )}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-xl bg-slate-50 px-2 py-2 text-center">
              <div className="flex items-center justify-center gap-1 text-[11px] font-semibold text-slate-600">
                <Thermometer size={11} className="text-rose-600" aria-hidden="true" /> Temp
              </div>
              <div className="tabular-nums text-xs font-black text-slate-900">
                {dailyStatus.temp_c}°C
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 px-2 py-2 text-center">
              <div className="flex items-center justify-center gap-1 text-[11px] font-semibold text-slate-600">
                <Droplets size={11} className="text-blue-600" aria-hidden="true" /> RH
              </div>
              <div className="tabular-nums text-xs font-black text-slate-900">
                {dailyStatus.humidity_pct}%
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 px-2 py-2 text-center">
              <div className="flex items-center justify-center gap-1 text-[11px] font-semibold text-slate-600">
                <Wind size={11} className="text-amber-600" aria-hidden="true" /> AQI
              </div>
              <div className="tabular-nums text-xs font-black text-amber-800">
                {Math.round(dailyStatus.aqi)}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 px-2 py-2 text-center">
              <div className="flex items-center justify-center gap-1 text-[11px] font-semibold text-slate-600">
                <Activity size={11} className="text-emerald-700" aria-hidden="true" /> PM2.5
              </div>
              <div className="tabular-nums text-xs font-black text-emerald-800">
                {Math.round(dailyStatus.pm2_5)}
              </div>
            </div>
          </div>

          <div className="mt-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold leading-snug text-emerald-950">
            {role === 'commuter'
              ? lang === 'hi'
                ? dailyStatus.commuter_tip_hi
                : lang === 'mr'
                ? dailyStatus.commuter_tip_mr
                : dailyStatus.commuter_tip_en
              : lang === 'hi'
              ? dailyStatus.resident_tip_hi
              : lang === 'mr'
              ? dailyStatus.resident_tip_mr
              : dailyStatus.resident_tip_en}
          </div>
        </section>
      )}

      {isDemo && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
          <CircleAlert className="mt-0.5 shrink-0 text-amber-600" size={15} />
          <div>
            <p className="font-bold">{s.demoData}</p>
            <p className="text-[11px] text-amber-700">{s.demoDisclaimer}</p>
          </div>
        </div>
      )}

      {loading && !visible.length ? (
        <div className="space-y-3" aria-busy="true">
          <div className="h-48 animate-pulse rounded-3xl bg-slate-200" />
        </div>
      ) : visible.length ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
              {region === 'MAHARASHTRA' ? s.maharashtra : s.mumbai}
            </span>
            <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold text-rose-700">
              {s.alertCount(visible.length)}
            </span>
          </div>
          {visible.map((alert) => (
            <ActionCard key={alert.thread_id} alert={alert} role={role} lang={lang} s={s} />
          ))}
        </div>
      ) : (
        <section className="rounded-3xl border border-emerald-200 bg-emerald-50 p-5">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
              <ShieldCheck size={20} />
            </div>
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
                {s.areaStatus}
              </p>
              <h2 className="mt-0.5 text-sm font-bold text-slate-900">{s.allClear}</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">{s.allClearHint}</p>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
