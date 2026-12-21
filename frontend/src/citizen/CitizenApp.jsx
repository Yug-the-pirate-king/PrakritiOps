// PrakritiOps — Dribbble Map-First Citizen Safety & SOS PWA
import { useEffect, useRef, useState } from 'react';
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
  Phone,
  Radio,
  Route,
  SlidersHorizontal,
  Sun,
  User,
  X,
} from 'lucide-react';
import CitizenMap, { REGION_CENTERS } from './components/CitizenMap.jsx';
import AlertsTab from './components/AlertsTab.jsx';
import SosTab, { SosFlasher } from './components/SosTab.jsx';
import ReportTab from './components/ReportTab.jsx';
import { LANGS, t } from './lib/i18n.js';
import { speak, stopSpeaking } from './lib/speech.js';
import { fetchNearbyHelp, respondToNearbyHelp } from './lib/citizenApi.js';
import { useRoadRoute } from './lib/useRoadRoute.js';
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

function readStoredIdSet(key) {
  try {
    return new Set(JSON.parse(localStorage.getItem(key) || '[]'));
  } catch {
    return new Set();
  }
}

function storeIdSet(key, ids) {
  try {
    localStorage.setItem(key, JSON.stringify([...ids]));
  } catch {
    /* ignore */
  }
}

function responderToken(requestId) {
  const key = `prakritiops-help-responder:${requestId}`;
  try {
    let token = localStorage.getItem(key);
    if (!token) {
      token =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `neighbor-${Date.now()}-${Math.random().toString(16).slice(2)}`;
      localStorage.setItem(key, token);
    }
    return token;
  } catch {
    return `neighbor-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }
}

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
  const [alertsSubTab, setAlertsSubTab] = useState('alerts'); // 'alerts' | 'help'
  const [respondedHelpIds, setRespondedHelpIds] = useState(() => readStoredIdSet('po.nearby.responded'));
  const [respondingHelpId, setRespondingHelpId] = useState('');
  const [nearbyPopup, setNearbyPopup] = useState(null);
  const dismissedPopupIdsRef = useRef(new Set());
  const [routeSelection, setRouteSelection] = useState(null);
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
  const { coords: userCoords, status: locationStatus, refreshLocation } = useCurrentLocation();
  const weatherLocation = userCoords || REGION_CENTERS[region] || REGION_CENTERS.MUMBAI;
  const { dailyStatus, refreshing: refreshingDaily, refreshLive: refreshDaily } = useDailyStatus(
    online,
    region,
    weatherLocation,
  );
  const queue = useReportQueue(online);

  const regionAlerts = alerts.filter((a) => a.region === region);
  const regionShelters = shelters.filter((p) => p.region === region);
  const centerCfg = REGION_CENTERS[region] || REGION_CENTERS.MUMBAI;
  const roadRoute = useRoadRoute(routeSelection);
  const activeCoords = userCoords || centerCfg;
  const liveTracking = online && !fromCache;
  const weatherSource = String(dailyStatus?.source || '').toLowerCase();
  const liveWeather =
    online &&
    Boolean(weatherSource) &&
    !weatherSource.includes('fallback') &&
    weatherSource !== 'routine_baseline' &&
    weatherSource !== 'cached_baseline';
  const weatherUpdatedAt = dailyStatus?.updated_at
    ? new Date(dailyStatus.updated_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : '—';
  const userLat = userCoords?.lat;
  const userLng = userCoords?.lng;

  const loadNearbyHelp = async () => {
    if (!online) {
      setNearbyHelpRequests([]);
      return;
    }
    try {
      const coords = userLat != null && userLng != null ? { lat: userLat, lng: userLng } : null;
      const requests = await fetchNearbyHelp(region, coords, 3000, DEFAULT_WARD[region]);
      setNearbyHelpRequests(requests);
      const ownIds = readStoredIdSet('po.nearby.own');
      const respondedIds = readStoredIdSet('po.nearby.responded');
      const incoming = requests.find(
        (r) =>
          !ownIds.has(r.id) &&
          !respondedIds.has(r.id) &&
          !dismissedPopupIdsRef.current.has(r.id),
      );
      if (incoming) {
        setNearbyPopup((prev) => {
          if (prev?.id === incoming.id) return incoming;
          if (navigator.vibrate) navigator.vibrate([180, 90, 180]);
          return incoming;
        });
      }
    } catch {
      setNearbyHelpRequests([]);
    }
  };

  useEffect(() => {
    let active = true;
    if (!online) {
      setNearbyHelpRequests([]);
      return undefined;
    }
    const run = () => {
      if (active) loadNearbyHelp();
    };
    run();
    const timer = window.setInterval(run, 8000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [online, region, userLat, userLng]);

  const offerHelp = async (request) => {
    if (!request?.id) return;
    setRespondingHelpId(request.id);
    try {
      await respondToNearbyHelp(request.id, responderToken(request.id));
      const nextIds = new Set(respondedHelpIds);
      nextIds.add(request.id);
      setRespondedHelpIds(nextIds);
      storeIdSet('po.nearby.responded', nextIds);
      dismissedPopupIdsRef.current.add(request.id);
      setNearbyPopup((prev) => (prev?.id === request.id ? null : prev));
      await loadNearbyHelp();
    } finally {
      setRespondingHelpId('');
    }
  };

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

  const showRoute = ({ lat, lng, label, mode = 'driving' }) => {
    if (
      lat == null ||
      lng == null ||
      !Number.isFinite(Number(lat)) ||
      !Number.isFinite(Number(lng))
    ) {
      return;
    }
    setRouteSelection({
      id: `${Date.now()}-${lat}-${lng}`,
      mode,
      origin: userCoords || centerCfg,
      originIsApproximate: !userCoords,
      destination: { lat: Number(lat), lng: Number(lng) },
      destinationLabel: label || 'Selected destination',
    });
    setActiveSheet(null);
  };

  return (
    <div
      lang={lang}
      className="relative w-full flex-1 h-[calc(100dvh-90px)] sm:h-[calc(100dvh-57px)] min-h-[540px] overflow-hidden bg-[#e9eef2]"
    >
      {/* Full-Bleed Light Map Stage */}
      <div className="absolute inset-0 z-0">
        <CitizenMap
          region={region}
          shelters={shelters}
          alerts={alerts}
          nearbyHelpRequests={nearbyHelpRequests}
          roadRoute={roadRoute}
          dailyStatus={dailyStatus}
          userCoords={userCoords}
          onLocateMe={refreshLocation}
          onShowRoute={showRoute}
        />
      </div>

      {/* Screen-reader live status updates */}
      <div className="sr-only" role="status" aria-live="polite">
        {checkInSaved ? 'Checked in safe and synced with ward coordinator.' : ''}
        {speakingDaily ? 'Reading ward safety guidance aloud.' : ''}
      </div>

      {/* Single Clean Floating Top Card (Leaves Map Unobstructed) */}
      <div className="pointer-events-none absolute inset-x-0 top-2.5 z-[450] mx-auto max-w-6xl px-3 sm:top-3 sm:px-5">
        <div className="pointer-events-auto rounded-2xl border border-slate-200/90 bg-white/95 p-2.5 shadow-lg shadow-slate-900/10 backdrop-blur-md sm:max-w-md sm:p-3">
          {/* Row 1: Resident Profile Pill + Bell & Menu */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              aria-expanded={activeSheet === 'settings'}
              onClick={() => toggleSheet('settings')}
              className="flex min-h-11 min-w-0 items-center gap-2.5 rounded-xl pr-2 text-left transition hover:bg-slate-50"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 text-white shadow-xs">
                <User size={17} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="truncate text-sm font-extrabold text-slate-900">
                  Hi, {role === 'commuter' ? s.commuter : s.resident}
                </div>
                <div className="truncate text-[11px] font-semibold text-slate-600">
                  {region === 'MAHARASHTRA' ? s.maharashtra : 'Mumbai'} · {lang.toUpperCase()}
                </div>
              </div>
            </button>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                aria-label={`Alerts (${regionAlerts.length + nearbyHelpRequests.length})`}
                aria-expanded={activeSheet === 'alerts'}
                onClick={() => toggleSheet('alerts')}
                className="relative flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-800 transition hover:bg-slate-100"
              >
                <Bell size={18} aria-hidden="true" />
                {(regionAlerts.length > 0 || nearbyHelpRequests.length > 0) && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#D92D20] px-1 text-[10px] font-black text-white">
                    {regionAlerts.length + nearbyHelpRequests.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                aria-label="Area & Language Settings"
                aria-expanded={activeSheet === 'settings'}
                onClick={() => toggleSheet('settings')}
                className="flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-800 transition hover:bg-slate-100"
              >
                <Menu size={18} aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Row 2: Compact Telemetry + Live GPS + Optional SOS Badge Strip */}
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2">
            <button
              type="button"
              onClick={() => toggleSheet('alerts')}
              className="flex min-w-0 flex-col items-start gap-1 text-left text-[11px] font-bold text-slate-700 hover:text-slate-950"
            >
              <span className="flex min-w-0 items-center gap-1.5">
                <span className="inline-flex shrink-0 items-center rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-black text-emerald-800">
                  Risk {dailyStatus?.risk_score ?? '--'}
                </span>
                <span className="tabular-nums truncate">
                  {dailyStatus?.temp_c ?? 31.8}°C · AQI {Math.round(dailyStatus?.aqi ?? 114)}
                </span>
              </span>
              <span className={`inline-flex items-center gap-1 text-[9px] font-extrabold uppercase tracking-wide ${liveWeather ? 'text-emerald-700' : 'text-amber-700'}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${liveWeather ? 'bg-emerald-600' : 'bg-amber-600'}`} />
                {liveWeather ? s.weatherLive : s.weatherSample} · {s.weatherUpdated} {weatherUpdatedAt}
              </span>
            </button>

            <div className="flex shrink-0 items-center gap-1.5">
              {nearbyHelpRequests.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setAlertsSubTab('help');
                    setActiveSheet('alerts');
                  }}
                  className="inline-flex min-h-8 items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-extrabold text-rose-800 ring-1 ring-rose-200 transition hover:bg-rose-200"
                >
                  <Radio size={11} aria-hidden="true" />
                  {nearbyHelpRequests.length} SOS Nearby
                </button>
              )}
              <button
                type="button"
                onClick={refreshLocation}
                className={`inline-flex min-h-8 items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 transition ${
                  liveTracking
                    ? 'bg-emerald-50 text-emerald-800 ring-emerald-200 hover:bg-emerald-100'
                    : 'bg-amber-50 text-amber-900 ring-amber-200 hover:bg-amber-100'
                }`}
              >
                <LocateFixed size={11} aria-hidden="true" />
                {locationStatus === 'granted'
                  ? liveTracking
                    ? 'GPS Live'
                    : 'GPS Cached'
                  : locationStatus === 'locating'
                  ? 'Locating…'
                  : 'Locate'}
              </button>
            </div>
          </div>
        </div>

        {routeSelection && roadRoute.status !== 'idle' && (
          <section className="pointer-events-auto mt-2 flex max-w-xl items-start gap-2.5 rounded-2xl border border-blue-200 bg-white/97 px-3.5 py-2.5 shadow-lg shadow-slate-900/10 backdrop-blur-md">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <Route size={16} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-extrabold text-slate-900">
                {s.routeTitle} · {routeSelection.destinationLabel}
              </p>
              <p className="mt-0.5 text-[10px] leading-relaxed text-slate-600">
                {roadRoute.status === 'loading'
                  ? s.routeLoading
                  : roadRoute.status === 'ready'
                  ? `${(roadRoute.distance_m / 1000).toFixed(1)} km · ${Math.max(1, Math.round(roadRoute.duration_s / 60))} min`
                  : s.routeUnavailable}
                {routeSelection.originIsApproximate ? ` · ${s.routeApproximate}` : ''}
              </p>
              <p className="mt-1 text-[9px] leading-relaxed text-amber-800">{s.routeDisclaimer}</p>
            </div>
            <button
              type="button"
              onClick={() => setRouteSelection(null)}
              aria-label={s.routeClose}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
            >
              <X size={15} />
            </button>
          </section>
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
          className="pointer-events-auto fixed inset-x-2 bottom-2 top-16 z-[500] flex flex-col overflow-hidden rounded-3xl border border-slate-200/95 bg-white/98 shadow-2xl shadow-slate-900/20 backdrop-blur-xl md:absolute md:inset-x-auto md:bottom-6 md:left-5 md:top-32 md:z-[460] md:w-[430px]"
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
              userCoords={userCoords}
              onLocateMe={refreshLocation}
              onShowRoute={showRoute}
              alertsSubTab={alertsSubTab}
              onAlertsSubTabChange={setAlertsSubTab}
              nearbyHelpRequests={nearbyHelpRequests}
              myRequestIds={readStoredIdSet('po.nearby.own')}
              respondedHelpIds={respondedHelpIds}
              respondingHelpId={respondingHelpId}
              onOfferHelp={offerHelp}
              onRefreshNearbyHelp={loadNearbyHelp}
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
              userCoords={userCoords}
              onLocateMe={refreshLocation}
              onShowRoute={showRoute}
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
              userCoords={userCoords}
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

      {/* Floating Bottom Check-In + Icon Circles + Giant Red SOS Dock (Dribbble style) */}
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

        {/* Row 1: 4 Floating White Action Circles */}
        <div role="toolbar" aria-label="Quick citizen actions" className="pointer-events-auto flex items-center justify-center gap-3">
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
            <MapPin size={19} aria-hidden="true" />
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
            className="relative flex h-14 min-w-[124px] items-center justify-center gap-2 rounded-full bg-[#D92D20] px-7 text-base font-black tracking-wider text-white shadow-xl shadow-red-600/35 transition hover:bg-red-700 active:scale-95"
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

      {nearbyPopup && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="nearby-sos-popup-title"
          className="fixed inset-x-3 top-20 z-[650] mx-auto max-w-md rounded-3xl border-2 border-rose-500 bg-white p-4 shadow-2xl shadow-rose-900/25 sm:top-24"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-rose-600 text-white animate-pulse">
                <Radio size={18} aria-hidden="true" />
              </span>
              <div>
                <p className="text-[10px] font-black uppercase tracking-wider text-rose-700">
                  Nearby SOS Alert · {nearbyPopup.distance_m != null ? `~${nearbyPopup.distance_m} m` : 'Same Ward'}
                </p>
                <h3 id="nearby-sos-popup-title" className="text-sm font-extrabold text-slate-900">
                  {nearbyPopup.ward}
                </h3>
              </div>
            </div>
            <button
              type="button"
              aria-label="Dismiss popup"
              onClick={() => {
                dismissedPopupIdsRef.current.add(nearbyPopup.id);
                setNearbyPopup(null);
              }}
              className="flex h-8 w-8 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X size={16} />
            </button>
          </div>
          <p className="mt-2.5 rounded-2xl bg-rose-50 px-3 py-2.5 text-sm font-semibold leading-relaxed text-slate-900">
            {nearbyPopup.message}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {nearbyPopup.lat != null && nearbyPopup.lng != null && (
              <button
                type="button"
                onClick={() => {
                  showRoute({
                    lat: nearbyPopup.lat,
                    lng: nearbyPopup.lng,
                    label: nearbyPopup.ward,
                    mode: 'foot',
                  });
                  dismissedPopupIdsRef.current.add(nearbyPopup.id);
                  setNearbyPopup(null);
                }}
                className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-extrabold text-slate-800 hover:bg-slate-100"
              >
                <Route size={14} aria-hidden="true" />
                Show Route
              </button>
            )}
            <button
              type="button"
              disabled={respondingHelpId === nearbyPopup.id}
              onClick={() => offerHelp(nearbyPopup)}
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-3 text-xs font-extrabold text-white shadow-sm hover:bg-rose-700 disabled:opacity-60"
            >
              {respondingHelpId === nearbyPopup.id ? s.radioSending : s.radioRespond}
            </button>
          </div>
        </div>
      )}

      {quickFlash && <SosFlasher s={s} onClose={() => setQuickFlash(false)} />}
    </div>
  );
}
