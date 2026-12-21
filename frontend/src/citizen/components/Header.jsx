import { House, Bus, Wifi, WifiOff } from 'lucide-react'
import { LANGS } from '../lib/i18n.js'

function Segmented({ options, value, onChange, label }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-xl bg-slate-800 p-1 gap-1">
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={`flex-1 flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-sm font-semibold transition
              ${active ? 'bg-white text-slate-900 shadow' : 'text-slate-300 hover:text-white'}`}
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
      <div
        className={`flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold tracking-wide
          ${live ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/40' : 'bg-amber-500/15 text-amber-300 ring-1 ring-amber-400/40'}`}
      >
        {live ? <Wifi size={14} /> : <WifiOff size={14} />}
        <span>{live ? s.online : s.offline}</span>
      </div>
      <span className="whitespace-nowrap text-[11px] text-slate-400">
        {s.lastUpdated} {time}
      </span>
    </div>
  )
}

export default function Header({ s, role, setRole, lang, setLang, region, setRegion, online, fromCache, lastUpdated }) {
  return (
    <header className="sticky top-0 z-20 bg-slate-950/95 backdrop-blur border-b border-slate-800 px-4 pt-3 pb-3 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-extrabold text-white leading-tight">{s.appName}</h1>
          <p className="text-xs text-slate-400">{s.tagline}</p>
        </div>
        <StatusBadge online={online} fromCache={fromCache} lastUpdated={lastUpdated} s={s} />
      </div>

      <Segmented
        label="Language"
        value={lang}
        onChange={setLang}
        options={LANGS.map((l) => ({ value: l.code, label: l.label }))}
      />

      <div className="grid grid-cols-2 gap-2">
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
          className="rounded-xl bg-slate-800 text-white text-sm font-semibold px-3 py-2 border-0 outline-none focus:ring-2 focus:ring-white/40"
        >
          <option value="DELHI">{s.delhi}</option>
          <option value="MAHARASHTRA">{s.maharashtra}</option>
        </select>
      </div>
    </header>
  )
}
