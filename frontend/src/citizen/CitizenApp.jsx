// PrakritiOps — Dribbble Map-First Citizen Safety & SOS PWA
import { useEffect, useRef, useState } from 'react';
import {
  AudioLines,
  Bell,
  Check,
  ChevronRight,
  Flashlight,
  LifeBuoy,
  LocateFixed,
  MapPin,
  Menu,
  MessageSquareWarning,
  Radio,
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
import { fetchNearbyHelp } from './lib/citizenApi.js';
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
  MAHARASHTRA: 'Jalgaon Rural (demo)',
};

export default function CitizenApp() {
  const [lang, setLang] = usePersistentState('po.lang.v2', 'en');
  const [role, setRole] = usePersistentState('po.role', 'resident');
  const [region, setRegion] = usePersistentState('po.region.v2', 'MUMBAI');

  useEffect(() => {
    if (region !== 'MUMBAI' && region !== 'MAHARASHTRA') {
      setRegion('MUMBAI');
    }
  }, [region, setRegion]);
  const [activeSheet, setActiveSheet] = useState(() =>
    typeof window !== 'undefined' && window.innerWidth >= 768 ? 'alerts' : null,
  ); // 'alerts' | 'shelters' | 'report' | 'sos' | 'settings' | null
  const [checkInSaved, setCheckInSaved] = useState(false);
  const [quickFlash, setQuickFlash] = useState(false);
  const [speakingDaily, setSpeakingDaily] = useState(false);
  const [nearbyHelpRequests, setNearbyHelpRequests] = useState([]);
  const closeSheetBtnRef = useRef(null);

  useEffect(() => {
    if (!activeSheet) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setActiveSheet(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      closeSheetBtnRef.current?.focus();
    }
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeSheet]);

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
  const userLat = userCoords?.lat;
  const userLng = userCoords?.lng;

  useEffect(() => {
    let active = true;
    if (!online) {
      setNearbyHelpRequests([]);
      return undefined;
    }
    const loadNearbyHelp = async () => {
      try {
        const coords = userLat != null && userLng != null ? { lat: userLat, lng: userLng } : null;
        const requests = await fetchNearbyHelp(region, coords, 3000, DEFAULT_WARD[region]);
        if (active) setNearbyHelpRequests(requests);
      } catch {
        if (active) setNearbyHelpRequests([]);
      }
    };
    loadNearbyHelp();
    const timer = window.setInterval(loadNearbyHelp, 15000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [online, region, userLat, userLng]);

  const imSafe = async () => {
    await queue.addReport({
      type: 'IM_SAFE',
      region,
      ward: DEFAULT_WARD[region],
      note: userCoords
        ? 'Checked in safe from current location'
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
      className="relative w-full flex-1 h-[calc(100dvh-108px)] sm:h-[calc(100dvh-64px)] min-h-[540px] overflow-hidden bg-[#e9eef2]"
    >
      {/* Full-Bleed Light Map Stage */}
      <div className="absolute inset-0 z-0">
        <CitizenMap
          region={region}
          shelters={shelters}
          alerts={alerts}
          nearbyHelpRequests={nearbyHelpRequests}
          userCoords={userCoords}
          onLocateMe={refreshLocation}
        />
      </div>

      {/* Screen-reader live status updates */}
      <div className="sr-only" role="status" aria-live="polite">
        {checkInSaved ? 'Checked in safe and synced with ward coordinator.' : ''}
        {speakingDaily ? 'Reading ward safety guidance aloud.' : ''}
      </div>

      {/* Top Floating White Cards */}
      <div className="pointer-events-none absolute inset-x-0 top-2.5 z-[450] mx-auto max-w-6xl px-3 sm:top-3 sm:px-5">
        <div className="flex items-start justify-between gap-2">
          {/* Profile / Ward Pill */}
          <button
            type="button"
            aria-expanded={activeSheet === 'settings'}
            onClick={() => toggleSheet('settings')}
            className="pointer-events-auto flex min-h-11 items-center gap-2.5 rounded-2xl border border-slate-200/90 bg-white/95 px-3 py-1.5 text-left shadow-lg shadow-slate-900/10 backdrop-blur-md transition hover:bg-white"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 text-white shadow-sm">
              <Shield size={17} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
                <span>Hi, {role === 'commuter' ? s.commuter : s.resident}</span>
              </div>
              <div className="text-[11px] font-semibold text-slate-600">
                {region === 'MAHARASHTRA' ? s.maharashtra : s.mumbai} · {lang.toUpperCase()}
              </div>
            </div>
          </button>

          {/* Right Top Round Action Buttons (Bell + Menu) */}
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              aria-label={`Active Alerts (${regionAlerts.length})`}
              aria-expanded={activeSheet === 'alerts'}
              onClick={() => toggleSheet('alerts')}
              className="relative flex h-11 w-11 items-center justify-center rounded-full border border-slate-200/90 bg-white/95 text-slate-800 shadow-lg shadow-slate-900/10 backdrop-blur-md transition hover:bg-white"
            >
              <Bell size={19} aria-hidden="true" />
              {regionAlerts.length > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#D92D20] px-1 text-[10px] font-black text-white">
                  {regionAlerts.length}
                </span>
              )}
            </button>
            <button
              type="button"
              aria-label="Area & Language Menu"
              aria-expanded={activeSheet === 'settings'}
              onClick={() => toggleSheet('settings')}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-slate-200/90 bg-white/95 text-slate-800 shadow-lg shadow-slate-900/10 backdrop-blur-md transition hover:bg-white"
            >
              <Menu size={19} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Floating Address & Live Tracking Card */}
        <div className="pointer-events-auto mt-2 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/90 bg-white/95 px-3.5 py-2 shadow-lg shadow-slate-900/10 backdrop-blur-md sm:mt-2.5 sm:max-w-xl sm:px-4 sm:py-2.5">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 truncate text-xs font-extrabold text-slate-900">
              <span>{userCoords ? `Your Current Location · ${region === 'MUMBAI' ? 'Mumbai' : dailyStatus?.ward || region}` : dailyStatus?.ward || centerCfg.label}</span>
            </div>
            <div className="tabular-nums text-[11px] font-medium text-slate-600">
              {userCoords ? 'Current location active' : 'Mumbai'} · {dailyStatus?.temp_c ?? 31.8}°C · AQI {Math.round(dailyStatus?.aqi ?? 114)}
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={refreshLocation}
              className="inline-flex min-h-9 items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-800 ring-1 ring-blue-200 transition hover:bg-blue-100"
            >
              <LocateFixed size={12} aria-hidden="true" />
              {locationStatus === 'granted'
                ? 'GPS Live'
                : locationStatus === 'locating'
                ? 'Locating…'
                : 'Use Location'}
            </button>
            <span
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                liveTracking
                  ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                  : 'bg-amber-50 text-amber-900 ring-1 ring-amber-200'
              }`}
            >
              <span
                aria-hidden="true"
                className={`h-2 w-2 rounded-full ${
                  liveTracking ? 'bg-emerald-600 animate-pulse' : 'bg-amber-600'
                }`}
              />
              {liveTracking ? 'Live' : 'Cached'}
            </span>
          </div>
        </div>

        {nearbyHelpRequests.length > 0 && (
          <button
            type="button"
            onClick={() => setActiveSheet('sos')}
            className="pointer-events-auto mt-2 flex w-full max-w-xl items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50/95 px-3.5 py-2.5 text-left shadow-lg shadow-slate-900/10 backdrop-blur-md"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-600 text-white">
              <Radio size={17} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[10px] font-extrabold uppercase tracking-wide text-rose-700">
                {s.radioActiveCount(nearbyHelpRequests.length)} · {nearbyHelpRequests[0].ward}
              </span>
              <span className="mt-0.5 block truncate text-xs font-semibold text-slate-800">
                {nearbyHelpRequests[0].message}
              </span>
              <span className="mt-0.5 block text-[10px] font-bold text-rose-700">
                {s.radioResponseCount(nearbyHelpRequests[0].responder_count || 0)}
              </span>
            </span>
            <ChevronRight size={16} className="shrink-0 text-rose-700" />
          </button>
        )}

        {/* Mobile quick ward status chip when drawer is closed (preserves full Mumbai map on mobile!) */}
        {!activeSheet && dailyStatus && (
          <button
            type="button"
            onClick={() => setActiveSheet('alerts')}
            className="pointer-events-auto mt-2 inline-flex min-h-10 max-w-full items-center gap-2 rounded-full border border-slate-200 bg-white/95 px-3.5 py-1.5 text-left text-xs font-bold text-slate-900 shadow-md backdrop-blur-md transition hover:bg-white md:hidden"
          >
            <span className="inline-flex h-5 items-center rounded-full bg-emerald-100 px-2 text-[10px] font-black text-emerald-800">
              Risk {dailyStatus.risk_score ?? '--'}
            </span>
            <span className="truncate text-slate-700">Today&apos;s Ward Advice</span>
            <ChevronRight size={14} className="shrink-0 text-slate-500" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Mobile Tap-to-Close Backdrop */}
      {activeSheet && (
        <div
          aria-hidden="true"
          onClick={() => setActiveSheet(null)}
          className="fixed inset-0 z-[490] bg-slate-950/35 backdrop-blur-[2px] md:hidden"
        />
      )}

      {/* Expandable Sheet Drawer (Full Mobile Bottom Sheet / Desktop Left Panel) */}
      {activeSheet && (
        <aside
          role="dialog"
          aria-labelledby="citizen-sheet-title"
          aria-modal="false"
          className="pointer-events-auto fixed inset-x-2 bottom-2 top-16 z-[500] flex flex-col overflow-hidden rounded-3xl border border-slate-200/95 bg-white/98 shadow-2xl shadow-slate-900/20 backdrop-blur-xl md:absolute md:inset-x-auto md:bottom-6 md:left-5 md:top-36 md:z-[460] md:w-[430px]"
        >
          {/* Mobile Bottom-Sheet Drag Affordance */}
          <div className="flex justify-center pt-2 md:hidden" aria-hidden="true">
            <span className="h-1.5 w-10 rounded-full bg-slate-300" />
          </div>

          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5">
            <span
              id="citizen-sheet-title"
              className="text-xs font-extrabold uppercase tracking-wider text-slate-700"
            >
              {activeSheet === 'alerts' && s.everydayTitle}
              {activeSheet === 'shelters' && s.shelters}
              {activeSheet === 'report' && s.reportTitle}
              {activeSheet === 'sos' && s.sosTitle}
              {activeSheet === 'settings' && 'Area · Language · Role'}
            </span>
            <button
              ref={closeSheetBtnRef}
              type="button"
              onClick={() => setActiveSheet(null)}
              aria-label="Close panel"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-700 transition hover:bg-slate-200 hover:text-slate-900"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 pb-6">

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
              ward={DEFAULT_WARD[region]}
              online={online}
              initialNearbyHelpRequests={nearbyHelpRequests}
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
                    { id: 'MAHARASHTRA', label: s.maharashtra },
                  ].map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      aria-pressed={region === r.id}
                      onClick={() => setRegion(r.id)}
                      className={`flex min-h-11 items-center justify-between rounded-2xl border px-3.5 py-2.5 text-sm font-bold transition ${
                        region === r.id
                          ? 'border-blue-600 bg-blue-50 text-blue-900'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <span>{r.label}</span>
                      {region === r.id && <Check size={16} className="text-blue-700" aria-hidden="true" />}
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
                      aria-pressed={lang === l.code}
                      onClick={() => setLang(l.code)}
                      className={`min-h-11 rounded-xl border py-2 text-xs font-bold transition ${
                        lang === l.code
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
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
                      aria-pressed={role === item.id}
                      onClick={() => setRole(item.id)}
                      className={`min-h-11 rounded-xl border py-2 text-xs font-bold transition ${
                        role === item.id
                          ? 'border-emerald-700 bg-emerald-700 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
          </div>

          {/* Mobile sheet quick footer: 1-tap Check-in & SOS access */}
          <div className="flex items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/90 px-4 py-2.5 md:hidden">
            <button
              type="button"
              onClick={imSafe}
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-full border border-blue-200 bg-white px-3 text-xs font-extrabold text-blue-800 shadow-2xs"
            >
              <Check size={14} aria-hidden="true" />
              {checkInSaved ? 'Checked In Safe!' : 'Check In'}
            </button>
            {activeSheet !== 'sos' && (
              <button
                type="button"
                onClick={() => setActiveSheet('sos')}
                className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#D92D20] px-3 text-xs font-black text-white shadow-sm"
              >
                <LifeBuoy size={14} aria-hidden="true" />
                Open SOS
              </button>
            )}
          </div>
        </aside>
      )}

      {/* Floating Bottom Check-In + Icon Circles + Giant Red SOS Dock */}
      <div className="pointer-events-none fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 z-[470] flex w-full max-w-md -translate-x-1/2 flex-col items-center gap-2.5 px-3 md:left-auto md:right-6 md:w-auto md:translate-x-0">
        {/* Check In Pill */}
        <button
          type="button"
          onClick={imSafe}
          className={`pointer-events-auto inline-flex min-h-11 items-center gap-2 rounded-full border px-5 py-2 text-xs font-extrabold shadow-lg transition active:scale-95 ${
            checkInSaved
              ? 'border-emerald-300 bg-emerald-700 text-white'
              : 'border-blue-200 bg-[#EEF2FF] text-blue-800 hover:bg-blue-100'
          }`}
        >
          <span
            aria-hidden="true"
            className={`flex h-4 w-4 items-center justify-center rounded-full ${
              checkInSaved ? 'bg-white text-emerald-700' : 'bg-blue-700 text-white'
            }`}
          >
            <Check size={11} strokeWidth={3} />
          </span>
          {checkInSaved ? 'Checked In Safe!' : 'Check In (I’m Safe)'}
        </button>

        {/* Row 1: 5 Floating White Action Circles */}
        <div role="toolbar" aria-label="Quick citizen actions" className="pointer-events-auto flex items-center justify-center gap-2.5">
          <button
            type="button"
            aria-label="Alerts & Daily Safety"
            aria-expanded={activeSheet === 'alerts'}
            onClick={() => toggleSheet('alerts')}
            className={`relative flex h-12 w-12 items-center justify-center rounded-full border shadow-lg transition active:scale-95 ${
              activeSheet === 'alerts'
                ? 'border-blue-700 bg-blue-700 text-white'
                : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
            }`}
          >
            <Sun size={19} aria-hidden="true" />
            {regionAlerts.length > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#D92D20] px-1 text-[10px] font-black text-white">
                {regionAlerts.length}
              </span>
            )}
          </button>

          <button
            type="button"
            aria-label="Nearby Safe Shelters"
            aria-expanded={activeSheet === 'shelters'}
            onClick={() => toggleSheet('shelters')}
            className={`relative flex h-12 w-12 items-center justify-center rounded-full border shadow-lg transition active:scale-95 ${
              activeSheet === 'shelters'
                ? 'border-blue-700 bg-blue-700 text-white'
                : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
            }`}
          >
            <Users size={19} aria-hidden="true" />
            {regionShelters.length > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-700 px-1 text-[10px] font-black text-white">
                {regionShelters.length}
              </span>
            )}
          </button>

          <button
            type="button"
            aria-label="Report Ground Hazard"
            aria-expanded={activeSheet === 'report'}
            onClick={() => toggleSheet('report')}
            className={`relative flex h-12 w-12 items-center justify-center rounded-full border shadow-lg transition active:scale-95 ${
              activeSheet === 'report'
                ? 'border-blue-700 bg-blue-700 text-white'
                : 'border-slate-200 bg-white text-rose-700 hover:bg-slate-50'
            }`}
          >
            <MessageSquareWarning size={19} aria-hidden="true" />
            {queue.pending > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-700 px-1 text-[10px] font-black text-white">
                {queue.pending}
              </span>
            )}
          </button>

          <button
            type="button"
            aria-label="Map Shelters Pin"
            aria-expanded={activeSheet === 'shelters'}
            onClick={() => toggleSheet('shelters')}
            className="flex h-12 w-12 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-800 shadow-lg transition hover:bg-slate-50 active:scale-95"
          >
            <MapPin size={19} aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-label="Voice Read Aloud"
            aria-pressed={speakingDaily}
            onClick={handleQuickVoice}
            className={`flex h-12 w-12 items-center justify-center rounded-full border shadow-lg transition active:scale-95 ${
              speakingDaily
                ? 'border-blue-700 bg-blue-700 text-white'
                : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
            }`}
          >
            <AudioLines size={19} aria-hidden="true" />
          </button>
        </div>

        {/* Row 2: Settings + Giant Red SOS Pill + Flasher */}
        <div className="pointer-events-auto flex items-center justify-center gap-3">
          <button
            type="button"
            aria-label="Region and Language Settings"
            aria-expanded={activeSheet === 'settings'}
            onClick={() => toggleSheet('settings')}
            className="flex h-12 w-12 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-800 shadow-lg transition hover:bg-slate-50 active:scale-95"
          >
            <SlidersHorizontal size={18} aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-expanded={activeSheet === 'sos'}
            onClick={() => toggleSheet('sos')}
            className="flex h-14 min-w-[124px] items-center justify-center gap-2 rounded-full bg-[#D92D20] px-7 text-base font-black tracking-wider text-white shadow-xl shadow-red-600/35 transition hover:bg-red-700 active:scale-95"
          >
            <LifeBuoy size={18} aria-hidden="true" />
            SOS
          </button>

          <button
            type="button"
            aria-label="Flash SOS Beacon"
            onClick={() => setQuickFlash(true)}
            className="flex h-12 w-12 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-800 shadow-lg transition hover:bg-slate-50 active:scale-95"
          >
            <Flashlight size={18} aria-hidden="true" />
          </button>
        </div>
      </div>

      {quickFlash && <SosFlasher s={s} onClose={() => setQuickFlash(false)} />}
    </div>
  );
}
