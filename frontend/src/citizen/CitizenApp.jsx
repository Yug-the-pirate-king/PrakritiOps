// PrakritiOps — Dribbble Map-First Citizen Safety & SOS PWA
import { useState } from 'react';
import {
  AudioLines,
  Bell,
  Check,
  Flashlight,
  LifeBuoy,
  LocateFixed,
  MapPin,
  Menu,
  MessageSquareWarning,
  Shield,
  SlidersHorizontal,
  Sun,
  Users,
  X,
} from 'lucide-react';
import CitizenMap, { REGION_CENTERS } from './components/CitizenMap.jsx';
import AlertsTab from './components/AlertsTab.jsx';
import SosTab, { SosFlasher } from './components/SosTab.jsx';
import ReportTab from './components/ReportTab.jsx';
import { LANGS, t } from './lib/i18n.js';
import { speak, stopSpeaking } from './lib/speech.js';
import {
  useAlerts,
  useCurrentLocation,
  useDailyStatus,
  useOnline,
  usePersistentState,
  useReportQueue,
} from './lib/hooks.js';

const DEFAULT_WARD = {
  MUMBAI: 'Mumbai - Dadar / Hindmata (Central Mumbai)',
  DELHI: 'Ward 12 (demo)',
  MAHARASHTRA: 'Jalgaon Rural (demo)',
};

export default function CitizenApp() {
  const [lang, setLang] = usePersistentState('po.lang.v2', 'en');
  const [role, setRole] = usePersistentState('po.role', 'resident');
  const [region, setRegion] = usePersistentState('po.region.v2', 'MUMBAI');
  const [activeSheet, setActiveSheet] = useState('alerts'); // 'alerts' | 'shelters' | 'report' | 'sos' | 'settings' | null
  const [checkInSaved, setCheckInSaved] = useState(false);
  const [quickFlash, setQuickFlash] = useState(false);
  const [speakingDaily, setSpeakingDaily] = useState(false);

  const s = t(lang);
  const online = useOnline();
  const { alerts, shelters, isDemo, loading, fromCache } = useAlerts(online);
  const { dailyStatus, refreshing: refreshingDaily, refreshLive: refreshDaily } = useDailyStatus(
    online,
    region,
  );
  const { coords: userCoords, status: locationStatus, refreshLocation } = useCurrentLocation();
  const queue = useReportQueue(online);

  const regionAlerts = alerts.filter((a) => a.region === region);
  const regionShelters = shelters.filter((p) => p.region === region);
  const centerCfg = REGION_CENTERS[region] || REGION_CENTERS.MUMBAI;
  const activeCoords = userCoords || centerCfg;
  const liveTracking = online && !fromCache;

  const imSafe = async () => {
    await queue.addReport({
      type: 'IM_SAFE',
      region,
      ward: DEFAULT_WARD[region],
      note: userCoords
        ? `Checked in safe from GPS (${userCoords.lat}, ${userCoords.lng})`
        : 'Checked in safe via 1-tap Check In button',
      lat: activeCoords.lat,
      lng: activeCoords.lng,
      role,
      language: lang,
    });
    setCheckInSaved(true);
    setTimeout(() => setCheckInSaved(false), 3500);
  };

  const requestNearbyHelp = ({ lat, lng, note }) =>
    queue.addReport(
      {
        type: 'SOS',
        region,
        ward: DEFAULT_WARD[region],
        note,
        lat,
        lng,
        share_with_nearby: true,
        role,
        language: lang,
      },
      { waitForSync: true },
    );

  const handleQuickVoice = async () => {
    if (speakingDaily) {
      stopSpeaking();
      setSpeakingDaily(false);
      return;
    }
    const tip =
      role === 'commuter'
        ? lang === 'hi'
          ? dailyStatus.commuter_tip_hi
          : lang === 'mr'
          ? dailyStatus.commuter_tip_mr
          : dailyStatus.commuter_tip_en
        : lang === 'hi'
        ? dailyStatus.resident_tip_hi
        : lang === 'mr'
        ? dailyStatus.resident_tip_mr
        : dailyStatus.resident_tip_en;
    const speechLang = LANGS.find((l) => l.code === lang)?.speech || 'en-IN';
    setSpeakingDaily(true);
    await speak(`${dailyStatus.ward}. ${tip}`, speechLang, {
      onEnd: () => setSpeakingDaily(false),
    });
  };

  const toggleSheet = (name) => {
    setActiveSheet((prev) => (prev === name ? null : name));
  };

  return (
    <div
      lang={lang}
      className="relative h-[calc(100vh-61px)] min-h-[640px] w-full overflow-hidden bg-[#e9eef2]"
    >
      {/* Full-Bleed Light Map Stage */}
      <CitizenMap
        region={region}
        shelters={shelters}
        alerts={alerts}
        userCoords={userCoords}
        onLocateMe={refreshLocation}
      />

      {/* Top Floating White Cards (Dribbble Reference Header) */}
      <div className="pointer-events-none absolute inset-x-0 top-3 z-[450] mx-auto max-w-6xl px-3 sm:px-5">
        <div className="flex items-start justify-between gap-2">
          {/* Profile / Ward Pill */}
          <button
            type="button"
            onClick={() => toggleSheet('settings')}
            className="pointer-events-auto flex items-center gap-2.5 rounded-2xl border border-slate-200/90 bg-white/95 px-3 py-2 text-left shadow-lg shadow-slate-900/10 backdrop-blur-md transition hover:bg-white"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-sm">
              <Shield size={17} />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
                <span>Hi, {role === 'commuter' ? s.commuter : s.resident}</span>
              </div>
              <div className="text-[11px] font-semibold text-slate-500">
                {region === 'MUMBAI' ? s.mumbai : region === 'DELHI' ? s.delhi : s.maharashtra} ·{' '}
                {lang.toUpperCase()}
              </div>
            </div>
          </button>

          {/* Right Top Round Action Buttons (Bell + Menu) */}
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              aria-label="Active Alerts"
              onClick={() => toggleSheet('alerts')}
              className="relative flex h-11 w-11 items-center justify-center rounded-full border border-slate-200/90 bg-white/95 text-slate-800 shadow-lg shadow-slate-900/10 backdrop-blur-md transition hover:bg-white"
            >
              <Bell size={19} />
              {regionAlerts.length > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#FF3B30] px-1 text-[10px] font-black text-white">
                  {regionAlerts.length}
                </span>
              )}
            </button>
            <button
              type="button"
              aria-label="Area & Language Menu"
              onClick={() => toggleSheet('settings')}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-slate-200/90 bg-white/95 text-slate-800 shadow-lg shadow-slate-900/10 backdrop-blur-md transition hover:bg-white"
            >
              <Menu size={19} />
            </button>
          </div>
        </div>

        {/* Floating Address & Live Tracking Card */}
        <div className="pointer-events-auto mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/90 bg-white/95 px-4 py-2.5 shadow-lg shadow-slate-900/10 backdrop-blur-md sm:max-w-xl">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 truncate text-xs font-extrabold text-slate-900">
              <span>{userCoords ? `Your Current Location · ${region === 'MUMBAI' ? 'Mumbai' : dailyStatus?.ward || region}` : dailyStatus?.ward || centerCfg.label}</span>
            </div>
            <div className="tabular-nums text-[11px] font-medium text-slate-500">
              {userCoords ? 'GPS: ' : 'Mumbai Default: '}
              {activeCoords.lat.toFixed(4)}°N, {activeCoords.lng.toFixed(4)}°E
              {userCoords?.accuracy ? ` (±${userCoords.accuracy}m)` : ''} · {dailyStatus?.temp_c ?? 31.8}°C · AQI {Math.round(dailyStatus?.aqi ?? 114)}
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={refreshLocation}
              className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700 ring-1 ring-blue-200 transition hover:bg-blue-100"
            >
              <LocateFixed size={12} />
              {locationStatus === 'granted'
                ? 'GPS Live'
                : locationStatus === 'locating'
                ? 'Locating…'
                : 'Use My Location'}
            </button>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                liveTracking
                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                  : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  liveTracking ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
                }`}
              />
              {liveTracking ? 'Live' : 'Cached'}
            </span>
          </div>
        </div>
      </div>

      {/* Expandable Floating Sheet Drawer (Alerts / Everyday Safety / Shelters / Report / SOS / Settings) */}
      {activeSheet && (
        <aside
          aria-label="Citizen panel"
          className="pointer-events-auto absolute bottom-36 left-3 right-3 top-36 z-[460] overflow-y-auto rounded-3xl border border-slate-200/90 bg-white/95 p-4 shadow-2xl shadow-slate-900/15 backdrop-blur-xl sm:bottom-6 sm:left-5 sm:right-auto sm:top-36 sm:w-[430px]"
        >
          <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2.5">
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              {activeSheet === 'alerts' && s.everydayTitle}
              {activeSheet === 'shelters' && s.shelters}
              {activeSheet === 'report' && s.reportTitle}
              {activeSheet === 'sos' && s.sosTitle}
              {activeSheet === 'settings' && 'Area · Language · Role'}
            </span>
            <button
              type="button"
              onClick={() => setActiveSheet(null)}
              aria-label="Close panel"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
            >
              <X size={16} />
            </button>
          </div>

          {activeSheet === 'alerts' && (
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

          {activeSheet === 'shelters' && (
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
              showSheltersOnly
            />
          )}

          {activeSheet === 'report' && (
            <ReportTab
              key={region}
              s={s}
              lang={lang}
              role={role}
              region={region}
              defaultWard={DEFAULT_WARD[region]}
              queue={queue}
              online={online}
              userCoords={userCoords}
            />
          )}

          {activeSheet === 'sos' && (
            <SosTab
              s={s}
              region={region}
              online={online}
              onImSafe={imSafe}
              onRequestHelp={requestNearbyHelp}
            />
          )}

          {activeSheet === 'settings' && (
            <div className="space-y-4">
              <div>
                <div className="mb-1.5 text-xs font-bold text-slate-700">Select City / Region</div>
                <div className="grid grid-cols-1 gap-2">
                  {[
                    { id: 'MUMBAI', label: s.mumbai },
                    { id: 'DELHI', label: s.delhi },
                    { id: 'MAHARASHTRA', label: s.maharashtra },
                  ].map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setRegion(r.id)}
                      className={`flex items-center justify-between rounded-2xl border px-3.5 py-2.5 text-sm font-bold transition ${
                        region === r.id
                          ? 'border-blue-600 bg-blue-50 text-blue-900'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <span>{r.label}</span>
                      {region === r.id && <Check size={16} className="text-blue-600" />}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1.5 text-xs font-bold text-slate-700">Language</div>
                <div className="grid grid-cols-3 gap-2">
                  {LANGS.map((l) => (
                    <button
                      key={l.code}
                      type="button"
                      onClick={() => setLang(l.code)}
                      className={`rounded-xl border py-2 text-xs font-bold transition ${
                        lang === l.code
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700'
                      }`}
                    >
                      {l.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1.5 text-xs font-bold text-slate-700">Your Role</div>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'resident', label: s.resident },
                    { id: 'commuter', label: s.commuter },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setRole(item.id)}
                      className={`rounded-xl border py-2 text-xs font-bold transition ${
                        role === item.id
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </aside>
      )}

      {/* Floating Bottom Check-In + Icon Circles + Giant Red SOS Dock (Dribbble Centerpiece) */}
      <div className="pointer-events-none fixed bottom-4 left-1/2 z-[470] flex w-full max-w-md -translate-x-1/2 flex-col items-center gap-2.5 px-3 sm:left-auto sm:right-6 sm:translate-x-0">
        {/* Check In Pill */}
        <button
          type="button"
          onClick={imSafe}
          className={`pointer-events-auto inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-extrabold shadow-lg transition active:scale-95 ${
            checkInSaved
              ? 'border-emerald-300 bg-emerald-600 text-white'
              : 'border-blue-200 bg-[#EEF2FF] text-blue-700 hover:bg-blue-100'
          }`}
        >
          <span
            className={`flex h-4 w-4 items-center justify-center rounded-full ${
              checkInSaved ? 'bg-white text-emerald-600' : 'bg-blue-600 text-white'
            }`}
          >
            <Check size={11} strokeWidth={3} />
          </span>
          {checkInSaved ? 'Checked In Safe!' : 'Check In (I’m Safe)'}
        </button>

        {/* Row 1: 5 Floating White Action Circles */}
        <div className="pointer-events-auto flex items-center justify-center gap-2.5">
          <button
            type="button"
            aria-label="Alerts & Daily Safety"
            onClick={() => toggleSheet('alerts')}
            className={`relative flex h-12 w-12 items-center justify-center rounded-full border shadow-lg transition active:scale-95 ${
              activeSheet === 'alerts'
                ? 'border-blue-500 bg-blue-600 text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Sun size={19} />
            {regionAlerts.length > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#FF3B30] px-1 text-[10px] font-black text-white">
                {regionAlerts.length}
              </span>
            )}
          </button>

          <button
            type="button"
            aria-label="Nearby Safe Shelters"
            onClick={() => toggleSheet('shelters')}
            className={`relative flex h-12 w-12 items-center justify-center rounded-full border shadow-lg transition active:scale-95 ${
              activeSheet === 'shelters'
                ? 'border-blue-500 bg-blue-600 text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Users size={19} />
            {regionShelters.length > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-600 px-1 text-[10px] font-black text-white">
                {regionShelters.length}
              </span>
            )}
          </button>

          <button
            type="button"
            aria-label="Report Ground Hazard"
            onClick={() => toggleSheet('report')}
            className={`relative flex h-12 w-12 items-center justify-center rounded-full border shadow-lg transition active:scale-95 ${
              activeSheet === 'report'
                ? 'border-blue-500 bg-blue-600 text-white'
                : 'border-slate-200 bg-white text-rose-600 hover:bg-slate-50'
            }`}
          >
            <MessageSquareWarning size={19} />
            {queue.pending > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-black text-white">
                {queue.pending}
              </span>
            )}
          </button>

          <button
            type="button"
            aria-label="Map Shelters Pin"
            onClick={() => toggleSheet('shelters')}
            className="flex h-12 w-12 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-lg transition hover:bg-slate-50 active:scale-95"
          >
            <MapPin size={19} />
          </button>

          <button
            type="button"
            aria-label="Voice Read Aloud"
            onClick={handleQuickVoice}
            className={`flex h-12 w-12 items-center justify-center rounded-full border shadow-lg transition active:scale-95 ${
              speakingDaily
                ? 'border-blue-500 bg-blue-600 text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <AudioLines size={19} />
          </button>
        </div>

        {/* Row 2: Settings + Giant Red SOS Pill + Flasher */}
        <div className="pointer-events-auto flex items-center justify-center gap-3">
          <button
            type="button"
            aria-label="Region and Language Settings"
            onClick={() => toggleSheet('settings')}
            className="flex h-12 w-12 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-lg transition hover:bg-slate-50 active:scale-95"
          >
            <SlidersHorizontal size={18} />
          </button>

          <button
            type="button"
            onClick={() => toggleSheet('sos')}
            className="flex h-14 min-w-[116px] items-center justify-center gap-2 rounded-full bg-[#FF3B30] px-7 text-base font-black tracking-wider text-white shadow-xl shadow-red-500/40 transition hover:bg-red-600 active:scale-95"
          >
            <LifeBuoy size={18} />
            SOS
          </button>

          <button
            type="button"
            aria-label="Flash SOS Beacon"
            onClick={() => setQuickFlash(true)}
            className="flex h-12 w-12 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-lg transition hover:bg-slate-50 active:scale-95"
          >
            <Flashlight size={18} />
          </button>
        </div>
      </div>

      {quickFlash && <SosFlasher s={s} onClose={() => setQuickFlash(false)} />}
    </div>
  );
}
