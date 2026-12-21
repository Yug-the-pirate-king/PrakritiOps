// PrakritiOps — Citizen & Commuter Offline-First PWA (owner: Dishank)
// Tabs: Actions (approved alerts as 3-step cards) · SOS (zero-network kit) · Report (offline queue)
import { useState } from 'react'
import { Bell, LifeBuoy, MessageSquareWarning } from 'lucide-react'
import Header from './components/Header.jsx'
import AlertsTab from './components/AlertsTab.jsx'
import SosTab from './components/SosTab.jsx'
import ReportTab from './components/ReportTab.jsx'
import { t } from './lib/i18n.js'
import { useOnline, useAlerts, useReportQueue, usePersistentState } from './lib/hooks.js'

const DEFAULT_WARD = { DELHI: 'Ward 12 (demo)', MAHARASHTRA: 'Jalgaon Rural (demo)' }

export default function CitizenApp() {
  const [lang, setLang] = usePersistentState('po.lang', 'hi')
  const [role, setRole] = usePersistentState('po.role', 'resident')
  const [region, setRegion] = usePersistentState('po.region', 'DELHI')
  const [tab, setTab] = useState('alerts')

  const s = t(lang)
  const online = useOnline()
  const { alerts, shelters, lastUpdated, isDemo, loading, fromCache } = useAlerts(online)
  const queue = useReportQueue(online)

  const imSafe = () =>
    queue.addReport({
      type: 'IM_SAFE',
      region,
      ward: DEFAULT_WARD[region],
      note: '',
      lat: null,
      lng: null,
      role,
      language: lang,
    })

  const tabs = [
    { id: 'alerts', label: s.tabAlerts, icon: Bell },
    { id: 'sos', label: s.tabSos, icon: LifeBuoy, danger: true },
    { id: 'report', label: s.tabReport, icon: MessageSquareWarning, badge: queue.pending },
  ]

  return (
    <div lang={lang} className="mx-auto min-h-screen max-w-md bg-slate-950 pb-24">
      <Header
        s={s}
        role={role}
        setRole={setRole}
        lang={lang}
        setLang={setLang}
        region={region}
        setRegion={setRegion}
        online={online}
        fromCache={fromCache}
        lastUpdated={lastUpdated}
      />

      <main className="px-4 pt-4">
        {tab === 'alerts' && (
          <AlertsTab
            s={s}
            alerts={alerts}
            shelters={shelters}
            role={role}
            lang={lang}
            region={region}
            isDemo={isDemo}
            online={online}
            loading={loading}
          />
        )}
        {tab === 'sos' && <SosTab s={s} onImSafe={imSafe} />}
        {tab === 'report' && (
          <ReportTab
            key={region}
            s={s}
            lang={lang}
            role={role}
            region={region}
            defaultWard={DEFAULT_WARD[region]}
            queue={queue}
            online={online}
          />
        )}
      </main>

      <nav
        className="fixed bottom-0 left-1/2 z-30 w-full max-w-md -translate-x-1/2 border-t border-slate-800 bg-slate-950/95 backdrop-blur"
        aria-label="Main"
      >
        <ul className="grid grid-cols-3">
          {tabs.map(({ id, label, icon: Icon, danger, badge }) => {
            const active = tab === id
            return (
              <li key={id}>
                <button
                  onClick={() => setTab(id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative flex w-full flex-col items-center gap-1 py-3 text-xs font-bold
                    ${active ? (danger ? 'text-red-400' : 'text-white') : 'text-slate-500'}`}
                >
                  <Icon size={24} strokeWidth={active ? 2.75 : 2} />
                  {label}
                  {badge > 0 && (
                    <span className="absolute right-[28%] top-1.5 rounded-full bg-amber-500 px-1.5 text-[10px] font-black text-slate-950">
                      {badge}
                    </span>
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      </nav>
    </div>
  )
}
