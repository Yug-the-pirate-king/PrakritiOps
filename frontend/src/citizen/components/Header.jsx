import { House, Bus, WifiOff } from 'lucide-react'
import { LANGS } from '../lib/i18n.js'

function Segmented({ options, value, onChange, label }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-1 rounded-xl border border-white/[0.08] bg-white/[0.035] p-1">
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={`flex-1 flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-sm font-semibold transition
              ${active ? 'bg-emerald-200 text-[#092019] shadow-sm' : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'}`}
          >
            {o.icon}
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

export function StatusBadge({ online, fromCache, lastUpdated, s }) {
  const time = lastUpdated
    ? new Date(lastUpdated).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : '—'
  const live = online && !fromCache
  return (
    <div className="flex flex-col items-end gap-0.5" aria-live="polite">
      {!live && (
        <div className="flex items-center gap-1.5 whitespace-nowrap rounded-full bg-amber-500/15 px-3 py-1 text-xs font-bold tracking-wide text-amber-200 ring-1 ring-amber-400/30">
          <WifiOff size={14} />
          <span>{s.offline}</span>
        </div>
      )}
      <span className="whitespace-nowrap text-[11px] text-slate-400">
        {s.lastUpdated} {time}
      </span>
    </div>
  )
}

export default function Header({ s, role, setRole, lang, setLang, region, setRegion, online, fromCache, lastUpdated }) {
  return (
    <header className="border-b border-white/[0.07] bg-[#09141f]/75 px-4 py-4 sm:px-6">
      <div className="mx-auto max-w-[1440px] space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-300/80">{s.citizenTitle}</p>
          <h1 className="mt-0.5 text-lg font-extrabold leading-tight text-white sm:text-xl">{s.tagline}</h1>
        </div>
        <StatusBadge online={online} fromCache={fromCache} lastUpdated={lastUpdated} s={s} />
      </div>

      <div className="max-w-[720px]">
        <Segmented
          label="Language"
          value={lang}
          onChange={setLang}
          options={LANGS.map((l) => ({ value: l.code, label: l.label }))}
        />
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(200px,.65fr)] lg:max-w-[720px]">
        <Segmented
          label="Role"
          value={role}
          onChange={setRole}
          options={[
            { value: 'resident', label: s.resident, icon: <House size={16} /> },
            { value: 'commuter', label: s.commuter, icon: <Bus size={16} /> },
          ]}
        />
        <select
          aria-label={s.region}
          value={region}
          onChange={(e) => setRegion(e.target.value)}
          className="min-h-11 w-full rounded-xl border border-white/[0.08] bg-white/[0.045] px-3 py-2 text-sm font-semibold text-white outline-none transition focus:ring-2 focus:ring-emerald-300/60"
        >
          <option value="MUMBAI">{s.mumbai}</option>
          <option value="DELHI">{s.delhi}</option>
          <option value="MAHARASHTRA">{s.maharashtra}</option>
        </select>
      </div>
      </div>
    </header>
  )
}
