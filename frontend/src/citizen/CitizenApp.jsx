// PrakritiOps — Citizen & Commuter Offline-First PWA (owner: Dishank)
// Tabs: Actions (approved alerts as 3-step cards) · SOS (zero-network kit) · Report (offline queue)
import { useState } from 'react'
import { Bell, LifeBuoy, MessageSquareWarning } from 'lucide-react'
import Header from './components/Header.jsx'
import AlertsTab from './components/AlertsTab.jsx'
import SosTab from './components/SosTab.jsx'
import ReportTab from './components/ReportTab.jsx'
import { t } from './lib/i18n.js'
import { useOnline, useAlerts, useDailyStatus, useReportQueue, usePersistentState } from './lib/hooks.js'

const DEFAULT_WARD = {
  MUMBAI: 'Mumbai - Dadar / Hindmata (Central Mumbai)',
  DELHI: 'Ward 12 (demo)',
  MAHARASHTRA: 'Jalgaon Rural (demo)',
}

export default function CitizenApp() {
  const [lang, setLang] = usePersistentState('po.lang.v2', 'en')
  const [role, setRole] = usePersistentState('po.role', 'resident')
  const [region, setRegion] = usePersistentState('po.region.v2', 'MUMBAI')
  const [tab, setTab] = useState('alerts')

  const s = t(lang)
  const online = useOnline()
  const { alerts, shelters, lastUpdated, isDemo, loading, fromCache } = useAlerts(online)
  const { dailyStatus, refreshing: refreshingDaily, refreshLive: refreshDaily } = useDailyStatus(online, region)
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
    <div lang={lang} className="citizen-shell mx-auto min-h-screen max-w-6xl pb-28 sm:pb-8">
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

      <nav className="mx-auto hidden max-w-6xl px-4 pt-4 sm:block sm:px-6" aria-label="Citizen sections">
        <ul className="flex w-fit items-center gap-1 rounded-2xl border border-white/[0.08] bg-[#0a1520]/90 p-1">
          {tabs.map(({ id, label, icon: Icon, danger, badge }) => {
            const active = tab === id
            return (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => setTab(id)}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex min-h-10 items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition
                    ${active
                      ? danger
                        ? 'bg-rose-300/[0.12] text-rose-100'
                        : 'bg-white/[0.09] text-white'
                      : 'text-slate-400 hover:bg-white/[0.045] hover:text-slate-100'}`}
                >
                  <Icon size={17} strokeWidth={active ? 2.5 : 2} />
                  {label}
                  {badge > 0 && (
                    <span className="rounded-full bg-amber-300 px-1.5 py-0.5 text-[10px] font-black text-slate-950">
                      {badge}
                    </span>
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      </nav>

      <main className={`mx-auto px-4 py-5 sm:px-6 ${tab === 'alerts' ? 'max-w-6xl' : 'max-w-2xl'}`}>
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
            dailyStatus={dailyStatus}
            refreshingDaily={refreshingDaily}
            onRefreshDaily={refreshDaily}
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
        className="fixed bottom-0 left-1/2 z-30 w-full max-w-xl -translate-x-1/2 border border-b-0 border-white/10 bg-[#0a1520]/95 shadow-[0_-12px_36px_rgba(0,0,0,.3)] backdrop-blur-xl sm:hidden"
        aria-label="Main"
      >
        <ul className="grid grid-cols-3 pb-[env(safe-area-inset-bottom)] sm:pb-0">
          {tabs.map(({ id, label, icon: Icon, danger, badge }) => {
            const active = tab === id
            return (
              <li key={id}>
                <button
                  onClick={() => setTab(id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative flex min-h-16 w-full flex-col items-center justify-center gap-1 py-2 text-xs font-bold transition
                    ${active ? (danger ? 'text-rose-300' : 'text-emerald-200') : 'text-slate-500 hover:text-slate-200'}`}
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
