import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Bluetooth,
  CheckCircle2,
  Clock3,
  Flashlight,
  MapPin,
  Navigation,
  Phone,
  Radio,
  RefreshCw,
  Send,
  Share2,
  ShieldCheck,
  TriangleAlert,
  Users,
} from 'lucide-react';
import {
  buildRelayPacket,
  copyRelayText,
  formatRelayText,
  isWebBluetoothSupported,
  sendViaBluetoothGatt,
  shareOfflineViaDevice,
} from '../lib/bluetoothRelay.js';
import { fetchNearbyHelp, respondToNearbyHelp } from '../lib/citizenApi.js';

const NUMBERS = [
  { num: '108', key: 'n108', style: 'border-rose-200 bg-rose-50 text-rose-700' },
  { num: '1078', key: 'n1078', style: 'border-amber-200 bg-amber-50 text-amber-800' },
  { num: '101', key: 'n101', style: 'border-sky-200 bg-sky-50 text-sky-800' },
];

const UNIT = 300;
function sosPattern() {
  const seq = [];
  const letter = (marks) =>
    marks.forEach((m, i) => {
      seq.push([true, m === '.' ? 1 : 3]);
      if (i < marks.length - 1) seq.push([false, 1]);
    });
  letter(['.', '.', '.']);
  seq.push([false, 3]);
  letter(['-', '-', '-']);
  seq.push([false, 3]);
  letter(['.', '.', '.']);
  seq.push([false, 7]);
  return seq;
}

export function SosFlasher({ s, onClose }) {
  const [on, setOn] = useState(false);
  const closeRef = useRef(null);

  useLayoutEffect(() => {
    closeRef.current?.focus();
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    let cancelled = false;
    let timer;
    let wakeLock;
    const seq = sosPattern();

    navigator.wakeLock?.request?.('screen').then((w) => (wakeLock = w)).catch(() => {});

    let ctx, osc, gain, sirenLfo, sirenDepth;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      osc = ctx.createOscillator();
      gain = ctx.createGain();
      sirenLfo = ctx.createOscillator();
      sirenDepth = ctx.createGain();

      // A smooth alternating siren sweep is more recognizable than a fixed beep.
      osc.type = 'triangle';
      osc.frequency.value = 820;
      sirenLfo.type = 'sine';
      sirenLfo.frequency.value = 1.25;
      sirenDepth.gain.value = 260;
      sirenLfo.connect(sirenDepth).connect(osc.frequency);
      gain.gain.value = 1.0;
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      sirenLfo.start();
      ctx.resume().catch(() => {});
    } catch {
      /* ignore */
    }

    let i = 0;
    const step = () => {
      if (cancelled) return;
      const [isOn, units] = seq[i % seq.length];
      setOn(isOn);
      if (isOn && navigator.vibrate) navigator.vibrate(units * UNIT);
      i++;
      timer = setTimeout(step, units * UNIT);
    };
    step();

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      cancelled = true;
      clearTimeout(timer);
      navigator.vibrate?.(0);
      try {
        sirenLfo?.stop();
        osc?.stop();
        ctx?.close();
      } catch {
        /* ignore */
      }
      wakeLock?.release?.().catch(() => {});
    };
  }, [onClose]);

  return (
    <button
      ref={closeRef}
      type="button"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      className={`fixed inset-0 z-[1000] flex flex-col items-center justify-end pb-16 transition-none ${
        on ? 'bg-white' : 'bg-black'
      }`}
      aria-label={`${s.stopSignal}. Press Escape or tap anywhere to stop.`}
    >
      <span className={`text-6xl font-black tracking-[0.3em] ${on ? 'text-black' : 'text-white/75'}`}>
        SOS
      </span>
      <span
        className={`mt-4 rounded-full px-6 py-3 text-lg font-bold ${
          on ? 'bg-black text-white' : 'bg-white/20 text-white'
        }`}
      >
        {s.stopSignal}
      </span>
      <span className={`mt-3 text-xs font-semibold ${on ? 'text-black/70' : 'text-white/75'}`}>
        {s.maxAlarm}
      </span>
    </button>
  );
}

function readStoredIds(key) {
  try {
    return new Set(JSON.parse(localStorage.getItem(key) || '[]'));
  } catch {
    return new Set();
  }
}

function storeIds(key, ids) {
  try {
    localStorage.setItem(key, JSON.stringify([...ids]));
  } catch {
    /* Storage may be disabled; current-session state still works. */
  }
}

function responderToken(requestId) {
  const key = `prakritiops-help-responder:${requestId}`;
  try {
    let token = localStorage.getItem(key);
    if (!token) {
      token = typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `neighbor-${Date.now()}-${Math.random().toString(16).slice(2)}`;
      localStorage.setItem(key, token);
    }
    return token;
  } catch {
    return `neighbor-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }
}

export default function SosTab({
  s,
  onImSafe,
  onRequestHelp,
  online,
  region,
  ward,
  userCoords = null,
  onShowRoute,
  initialNearbyHelpRequests = [],
}) {
  const [flashing, setFlashing] = useState(false);
  const [safeDone, setSafeDone] = useState(false);
  const [shareConsent, setShareConsent] = useState(false);
  const [helpMessage, setHelpMessage] = useState('');
  const [helpCoords, setHelpCoords] = useState(() =>
    userCoords ? { lat: userCoords.lat, lng: userCoords.lng } : null,
  );
  const [locationBusy, setLocationBusy] = useState(false);
  const [shareState, setShareState] = useState('');
  const [nearbyRequests, setNearbyRequests] = useState(initialNearbyHelpRequests);
  const [nearbyEnabled, setNearbyEnabled] = useState(false);
  const [nearbyLoading, setNearbyLoading] = useState(false);
  const [nearbyError, setNearbyError] = useState('');
  const [respondingId, setRespondingId] = useState('');
  const [myRequestIds, setMyRequestIds] = useState(() => readStoredIds('po.nearby.own'));
  const [respondedIds, setRespondedIds] = useState(() => readStoredIds('po.nearby.responded'));
  const [btBusy, setBtBusy] = useState(false);
  const [btStatus, setBtStatus] = useState(null);

  const sendBluetoothSos = async () => {
    setBtBusy(true);
    setBtStatus(null);
    const packet = buildRelayPacket({
      type: 'SOS',
      region,
      ward: region === 'MAHARASHTRA' ? 'North Maharashtra' : 'Mumbai',
      note: helpMessage,
    });
    const res = await sendViaBluetoothGatt(packet);
    setBtStatus({ ...res, text: res.text || formatRelayText(packet) });
    setBtBusy(false);
  };

  const shareBluetoothSos = async () => {
    const packet = buildRelayPacket({
      type: 'SOS',
      region,
      ward: region === 'MAHARASHTRA' ? 'North Maharashtra' : 'Mumbai',
      note: helpMessage,
    });
    const res = await shareOfflineViaDevice(packet);
    setBtStatus(res);
  };

  const copyOfflineSosText = async () => {
    const packet = buildRelayPacket({
      type: 'SOS',
      region,
      ward: region === 'MAHARASHTRA' ? 'North Maharashtra' : 'Mumbai',
      note: helpMessage,
    });
    const text = formatRelayText(packet);
    let copied = copyRelayText(text);
    if (!copied && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        copied = true;
      } catch {
        copied = false;
      }
    }
    setBtStatus({
      ok: copied,
      text,
      message: copied
        ? 'Offline SOS message copied — paste into Bluetooth, SMS, or Quick Share.'
        : 'Select and copy the message box below.',
    });
  };

  useEffect(() => {
    if (userCoords && !helpCoords) {
      setHelpCoords({ lat: userCoords.lat, lng: userCoords.lng });
    }
  }, [userCoords, helpCoords]);

  useEffect(() => {
    setNearbyRequests(initialNearbyHelpRequests);
  }, [initialNearbyHelpRequests]);

  const acquireLocation = () =>
    new Promise((resolve) => {
      if (!navigator.geolocation) {
        resolve(null);
        return;
      }
      setLocationBusy(true);
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const location = {
            lat: Number(position.coords.latitude.toFixed(5)),
            lng: Number(position.coords.longitude.toFixed(5)),
          };
          setHelpCoords(location);
          setLocationBusy(false);
          resolve(location);
        },
        () => {
          setLocationBusy(false);
          resolve(null);
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
      );
    });

  const refreshNearby = async (location = helpCoords) => {
    if (!online) return;
    setNearbyLoading(true);
    setNearbyError('');
    try {
      const result = await fetchNearbyHelp(region, location, 3000, ward);
      setNearbyRequests(result);
    } catch {
      setNearbyError(s.radioFeedUnavailable);
    } finally {
      setNearbyLoading(false);
    }
  };

  useEffect(() => {
    if (!nearbyEnabled || !online) return undefined;
    refreshNearby(helpCoords);
    const timer = window.setInterval(() => refreshNearby(helpCoords), 15000);
    return () => window.clearInterval(timer);
  }, [nearbyEnabled, online, helpCoords, region, ward]);

  async function findNearby() {
    setNearbyEnabled(true);
    const location = helpCoords || (await acquireLocation());
    // GPS is optional: with location permission denied, the feed is limited
    // to the user's selected ward instead of exposing a broad city feed.
    if (!location && !ward) setNearbyError(s.radioNeedLocation);
    await refreshNearby(location);
  }

  async function shareHelpRequest() {
    if (!shareConsent) {
      setShareState('consent');
      return;
    }
    setShareState('sending');
    try {
      const report = await onRequestHelp({
        lat: helpCoords?.lat ?? null,
        lng: helpCoords?.lng ?? null,
        ward,
        note: helpMessage.trim().slice(0, 240),
      });
      const requestId = report?.client_id || report?.id;
      if (requestId) {
        const nextIds = new Set(myRequestIds);
        nextIds.add(requestId);
        setMyRequestIds(nextIds);
        storeIds('po.nearby.own', nextIds);
      }
      setShareState(report?.status === 'SENT' ? 'shared' : 'queued');
      setHelpMessage('');
      setNearbyEnabled(true);
      await refreshNearby(helpCoords);
    } catch {
      setShareState('queued');
    }
  }

  async function offerHelp(request) {
    setRespondingId(request.id);
    try {
      await respondToNearbyHelp(request.id, responderToken(request.id));
      const nextIds = new Set(respondedIds);
      nextIds.add(request.id);
      setRespondedIds(nextIds);
      storeIds('po.nearby.responded', nextIds);
      await refreshNearby(helpCoords);
    } catch {
      setNearbyError(s.radioFeedUnavailable);
    } finally {
      setRespondingId('');
    }
  }

  async function handleSafe() {
    await onImSafe();
    setSafeDone(true);
  }

  return (
    <div className="space-y-4">
      {/* SOS Flash Beacon on Top */}
      <section className="rounded-3xl border border-amber-200 bg-gradient-to-b from-amber-50 to-white p-4 shadow-sm">
        <div className="flex items-center justify-between text-xs font-bold text-slate-800">
          <span>Visual &amp; Audio Beacon</span>
          <span className="font-mono font-black tracking-widest text-rose-700">
            · · · — — — · · ·
          </span>
        </div>
        <button
          type="button"
          onClick={() => setFlashing(true)}
          className="mt-2.5 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 px-4 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-slate-800 active:scale-95"
        >
          <Flashlight size={18} aria-hidden="true" /> {s.flashSos}
        </button>
        <p className="mt-2 text-xs text-slate-600">{s.flashHint}</p>
        <p className="mt-1 flex items-center gap-1 text-[11px] font-medium text-amber-800">
          <TriangleAlert size={12} aria-hidden="true" /> {s.flashWarning}
        </p>
        <p className="mt-1 flex items-center gap-1 text-[11px] font-medium text-rose-700">
          <TriangleAlert size={12} aria-hidden="true" /> {s.alarmWarning}
        </p>
      </section>

      {/* Important Emergency Call Numbers Below SOS Flash */}
      <section className="rounded-3xl border border-rose-200 bg-gradient-to-b from-rose-50 to-white p-5 text-center shadow-sm">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-rose-700">
          <Radio size={12} className="animate-pulse" />
          {s.sosTitle}
        </div>
        <p className="mx-auto mt-1.5 max-w-sm text-xs text-slate-600">{s.sosHint}</p>

        <div className="relative my-6 flex items-center justify-center">
          <span
            aria-hidden="true"
            className="animate-radar-ring absolute h-36 w-36 rounded-full border-2 border-rose-400/50 bg-rose-500/10"
          />
          <span
            aria-hidden="true"
            className="animate-radar-ring-delayed absolute h-36 w-36 rounded-full border border-rose-300/50 bg-rose-500/10"
          />
          <a
            href="tel:112"
            aria-label={`${s.call} 112 — ${s.n112}`}
            className="relative flex h-32 w-32 flex-col items-center justify-center rounded-full border-4 border-white bg-[#FF3B30] text-white shadow-xl shadow-red-500/40 transition active:scale-95"
          >
            <Phone size={22} className="mb-0.5" />
            <span className="tabular-nums text-3xl font-black leading-none">112</span>
            <span className="mt-1 text-[10px] font-extrabold uppercase tracking-widest text-rose-100">
              {s.call} SOS
            </span>
          </a>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {NUMBERS.map((n) => (
            <a
              key={n.num}
              href={`tel:${n.num}`}
              aria-label={`${s.call} ${n.num} — ${s[n.key]}`}
              className={`flex flex-col items-center justify-center rounded-2xl border px-2 py-2.5 text-center transition active:scale-95 ${n.style}`}
            >
              <span className="tabular-nums flex items-center gap-1 text-lg font-black">
                <Phone size={13} />
                {n.num}
              </span>
              <span className="mt-0.5 text-[10px] font-bold leading-tight opacity-85">
                {s[n.key]}
              </span>
            </a>
          ))}
        </div>
      </section>

      <section className="space-y-4 rounded-3xl border border-blue-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-blue-200 bg-blue-50 text-blue-700">
            <Radio size={20} />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-extrabold text-slate-900">{s.radioTitle}</h2>
              <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-700 ring-1 ring-blue-200">
                {s.radioExpiry}
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">{s.radioHint}</p>
          </div>
        </div>

        <label className="block">
          <span className="mb-1.5 block text-xs font-bold text-slate-700">{s.radioMessage}</span>
          <textarea
            value={helpMessage}
            onChange={(event) => setHelpMessage(event.target.value.slice(0, 240))}
            rows={2}
            maxLength={240}
            placeholder={s.radioPlaceholder}
            className="w-full resize-y rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm leading-relaxed text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white"
          />
          <span className="mt-1 block text-right text-[11px] font-medium text-slate-600">
            {helpMessage.length}/240
          </span>
        </label>

        <button
          type="button"
          onClick={async () => {
            const location = await acquireLocation();
            setShareState(location ? '' : 'location-error');
          }}
          disabled={locationBusy}
          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-100 disabled:opacity-60"
        >
          <MapPin size={16} className="text-blue-600" />
          {locationBusy
            ? s.radioLocating
            : helpCoords
            ? s.radioLocationReady
            : s.radioLocation}
        </button>

        <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-blue-100 bg-blue-50/70 p-3.5">
          <input
            type="checkbox"
            checked={shareConsent}
            onChange={(event) => {
              setShareConsent(event.target.checked);
              if (event.target.checked && shareState === 'consent') setShareState('');
            }}
            className="mt-0.5 h-4 w-4 accent-blue-700"
          />
          <span className="text-xs font-semibold leading-relaxed text-blue-950">
            {s.radioConsent}
            <span className="mt-1 block font-normal text-blue-800/80">{s.radioPrivacy}</span>
          </span>
        </label>

        <button
          type="button"
          disabled={!shareConsent || shareState === 'sending'}
          onClick={shareHelpRequest}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-blue-700 px-4 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-blue-800 active:scale-[.99] disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500 disabled:shadow-none"
        >
          <Send size={16} />
          {shareState === 'sending' ? s.radioSending : online ? s.radioShare : s.radioQueue}
        </button>

        {shareState && shareState !== 'sending' && (
          <p
            role="status"
            className={`rounded-xl px-3 py-2.5 text-xs font-semibold leading-relaxed ${
              shareState === 'shared'
                ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                : shareState === 'consent' || shareState === 'location' || shareState === 'location-error'
                ? 'border border-amber-200 bg-amber-50 text-amber-900'
                : 'border border-blue-200 bg-blue-50 text-blue-900'
            }`}
          >
            {shareState === 'shared'
              ? s.radioShared
              : shareState === 'consent'
              ? s.radioConsentRequired
              : shareState === 'location' || shareState === 'location-error'
              ? s.radioLocationError
              : online
              ? s.radioPending
              : s.radioQueued}
          </p>
        )}

        <div className="border-t border-slate-100 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">{s.radioNearbyTitle}</h3>
              <p className="mt-0.5 text-[11px] text-slate-500">{s.radioDistanceRange}</p>
            </div>
            <button
              type="button"
              onClick={findNearby}
              disabled={!online || locationBusy || nearbyLoading}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-bold text-blue-800 transition hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw size={13} className={nearbyLoading ? 'animate-spin' : ''} />
              {s.radioFind}
            </button>
          </div>

          {!online && (
            <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900">
              {s.radioOffline}
            </p>
          )}

          {/* Offline Bluetooth BLE & Device Share Relay */}
          <div className="mt-3 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Bluetooth size={16} className="text-indigo-700" aria-hidden="true" />
                <span className="text-xs font-extrabold text-indigo-950">
                  Offline Bluetooth Relay
                </span>
              </div>
              <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-indigo-700 ring-1 ring-indigo-200">
                No Internet Needed
              </span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-indigo-900/80">
              Send your SOS message over Web Bluetooth (BLE GATT beacons/relays) or share via OS Bluetooth / Quick Share when offline.
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={btBusy}
                onClick={sendBluetoothSos}
                className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-700 px-3 py-2 text-xs font-extrabold text-white shadow-xs transition hover:bg-indigo-800 disabled:opacity-50"
              >
                <Bluetooth size={14} aria-hidden="true" />
                {btBusy
                  ? 'Scanning BLE…'
                  : isWebBluetoothSupported()
                  ? 'Send via Bluetooth (BLE)'
                  : 'Bluetooth (BLE)'}
              </button>
              <button
                type="button"
                onClick={shareBluetoothSos}
                className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs font-extrabold text-indigo-800 transition hover:bg-indigo-50"
              >
                <Share2 size={14} aria-hidden="true" />
                OS Bluetooth / Share
              </button>
            </div>
            {btStatus && (
              <div className="mt-2.5 space-y-2">
                <p
                  role="status"
                  aria-live="polite"
                  className={`rounded-xl px-3 py-2 text-xs font-semibold leading-relaxed ${
                    btStatus.ok
                      ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border border-amber-200 bg-amber-50 text-amber-900'
                  }`}
                >
                  {btStatus.message}
                </p>
                {btStatus.text && (
                  <div className="rounded-xl border border-indigo-200 bg-white p-2.5">
                    <textarea
                      readOnly
                      rows={4}
                      aria-label="Offline SOS message"
                      value={btStatus.text}
                      onFocus={(e) => e.target.select()}
                      className="w-full resize-none bg-transparent text-xs font-medium text-slate-800 outline-none"
                    />
                    <button
                      type="button"
                      onClick={copyOfflineSosText}
                      className="mt-1.5 inline-flex min-h-9 items-center rounded-lg bg-slate-900 px-3 py-1 text-[11px] font-bold text-white hover:bg-slate-700"
                    >
                      Copy SOS Message
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
          {nearbyError && (
            <p role="alert" className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">
              {nearbyError}
            </p>
          )}
          {nearbyEnabled && online && nearbyRequests.length === 0 && !nearbyLoading && !nearbyError && (
            <p className="mt-3 rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-3 py-5 text-center text-xs text-slate-500">
              {s.radioEmpty}
            </p>
          )}
          {nearbyRequests.length > 0 && (
            <ul className="mt-3 space-y-2.5">
              {nearbyRequests.map((request) => {
                const isMine = myRequestIds.has(request.id);
                const alreadyResponded = respondedIds.has(request.id);
                return (
                  <li key={request.id} className="rounded-2xl border border-rose-100 bg-rose-50/55 p-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-[10px] font-extrabold uppercase tracking-wide text-rose-700">
                            {request.ward}
                          </p>
                          {isMine && (
                            <span className="rounded-full bg-white px-2 py-0.5 text-[9px] font-extrabold text-blue-700 ring-1 ring-blue-200">
                              {s.radioYourRequest}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 break-words text-sm font-semibold leading-relaxed text-slate-900">
                          {request.message}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-white px-2 py-1 text-[10px] font-bold text-slate-600 ring-1 ring-slate-200">
                        {request.distance_m == null ? s.radioWardOnly : s.radioDistance(request.distance_m)}
                      </span>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-rose-100 pt-2.5">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                        <Users size={13} />
                        {s.radioResponseCount(request.responder_count || 0)}
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        {!isMine && (
                          <>
                            {request.lat != null && request.lng != null && (
                              <button
                                type="button"
                                onClick={() => onShowRoute?.({
                                  lat: request.lat,
                                  lng: request.lng,
                                  label: request.ward,
                                  mode: 'foot',
                                })}
                                className="inline-flex min-h-11 items-center gap-1 rounded-full border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-800 transition hover:bg-slate-50 disabled:opacity-60"
                              >
                                <Navigation size={13} aria-hidden="true" />
                                {s.radioDirections}
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={!online || alreadyResponded || respondingId === request.id}
                              onClick={() => offerHelp(request)}
                              className={`min-h-11 rounded-full px-4 py-1.5 text-xs font-extrabold transition ${
                                alreadyResponded
                                  ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                                  : 'bg-slate-900 text-white hover:bg-slate-700'
                              } disabled:cursor-not-allowed disabled:opacity-60`}
                            >
                              {alreadyResponded
                                ? s.radioResponded
                                : respondingId === request.id
                                ? s.radioSending
                                : s.radioRespond}
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      <button
        type="button"
        onClick={handleSafe}
        className="flex min-h-12 w-full items-center justify-center gap-2.5 rounded-2xl bg-emerald-700 px-4 py-3.5 text-base font-black text-white shadow-md shadow-emerald-600/20 transition hover:bg-emerald-800 active:scale-[.99]"
      >
        <ShieldCheck size={20} aria-hidden="true" /> {s.imSafe}
      </button>
      {safeDone && (
        <p className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
          <CheckCircle2 size={15} />
          {s.imSafeDone}
        </p>
      )}

      {flashing && <SosFlasher s={s} onClose={() => setFlashing(false)} />}
    </div>
  );
}
