import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Flashlight,
  MapPin,
  PhoneCall,
  Radio,
  RefreshCw,
  Send,
  Volume2,
} from 'lucide-react';
import { WARD_COORDINATES } from '../api/mockData';
import { submitCitizenReport, syncOfflineReports } from '../api/client';
import { getAllLocalReports } from '../db/offlineDb';

// SOS in Morse timing (ms): 3 dots, 3 dashes, 3 dots, pause
const SOS_SEQUENCE = [
  { on: true, ms: 180 },
  { on: false, ms: 160 },
  { on: true, ms: 180 },
  { on: false, ms: 160 },
  { on: true, ms: 180 },
  { on: false, ms: 380 },
  { on: true, ms: 520 },
  { on: false, ms: 160 },
  { on: true, ms: 520 },
  { on: false, ms: 160 },
  { on: true, ms: 520 },
  { on: false, ms: 380 },
  { on: true, ms: 180 },
  { on: false, ms: 160 },
  { on: true, ms: 180 },
  { on: false, ms: 160 },
  { on: true, ms: 180 },
  { on: false, ms: 950 },
];

const EMERGENCY_NUMBERS = [
  { number: '112', label: 'National Emergency', desc: 'Police / Fire / Disaster (works on low signal)' },
  { number: '1078', label: 'NDMA Helpline', desc: 'Flood & Heatwave Disaster Relief' },
  { number: '108', label: 'Ambulance', desc: 'Medical Emergency & Heatstroke' },
];

const REPORT_TYPES = [
  { value: 'SAFE', label: "I'm Safe", color: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' },
  { value: 'ROAD_BLOCKED', label: 'Road / Underpass Flooded', color: 'bg-amber-500/20 text-amber-300 border-amber-500/40' },
  { value: 'WATER_SHORTAGE', label: 'Acute Water Shortage', color: 'bg-sky-500/20 text-sky-300 border-sky-500/40' },
  { value: 'SOS', label: 'Need Urgent Rescue (SOS)', color: 'bg-rose-500/20 text-rose-300 border-rose-500/40' },
];

export default function SosToolkit({ strings, isOnline, onQueueChanged }) {
  const [flashing, setFlashing] = useState(false);
  const [flashLit, setFlashLit] = useState(false);
  const [beepEnabled, setBeepEnabled] = useState(false);
  const [ward, setWard] = useState(Object.keys(WARD_COORDINATES)[0]);
  const [reportType, setReportType] = useState('ROAD_BLOCKED');
  const [note, setNote] = useState('');
  const [gpsCoords, setGpsCoords] = useState(null);
  const [submitBanner, setSubmitBanner] = useState(null);
  const [localReports, setLocalReports] = useState([]);
  const [syncing, setSyncing] = useState(false);

  const audioCtxRef = useRef(null);
  const timerRef = useRef(null);

  const loadReports = async () => {
    const items = await getAllLocalReports();
    setLocalReports(items);
    if (onQueueChanged) onQueueChanged();
  };

  useEffect(() => {
    loadReports();
  }, []);

  useEffect(() => {
    if (!flashing) {
      setFlashLit(false);
      if (timerRef.current) clearTimeout(timerRef.current);
      return;
    }

    let idx = 0;
    let cancelled = false;

    const playTone = (durationMs) => {
      if (!beepEnabled) return;
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        if (!audioCtxRef.current) audioCtxRef.current = new AudioCtx();
        const ctx = audioCtxRef.current;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = 880;
        gain.gain.value = 0.08;
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + durationMs / 1000);
      } catch {
        // Ignore audio context block if browser restricts autoplay
      }
    };

    const tick = () => {
      if (cancelled) return;
      const step = SOS_SEQUENCE[idx];
      setFlashLit(step.on);
      if (step.on) playTone(step.ms);
      idx = (idx + 1) % SOS_SEQUENCE.length;
      timerRef.current = setTimeout(tick, step.ms);
    };

    tick();
    return () => {
      cancelled = true;
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [flashing, beepEnabled]);

  const handleCaptureGps = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsCoords({
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
        });
      },
      () => {
        const fallback = WARD_COORDINATES[ward];
        if (fallback) {
          setGpsCoords({ lat: fallback.lat, lng: fallback.lng });
        }
      },
      { timeout: 4000 }
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const res = await submitCitizenReport({
      ward,
      report_type: reportType,
      note: note.trim() || `${reportType.replace('_', ' ')} reported from ${ward}`,
      lat: gpsCoords?.lat,
      lng: gpsCoords?.lng,
    });
    setNote('');
    setSubmitBanner(
      res.status === 'QUEUED_OFFLINE'
        ? { type: 'offline', text: strings.reportSavedOffline }
        : { type: 'online', text: strings.reportSynced }
    );
    await loadReports();
  };

  const handleManualSync = async () => {
    setSyncing(true);
    try {
      await syncOfflineReports();
      await loadReports();
    } finally {
      setSyncing(false);
    }
  };

  const pendingCount = localReports.filter((r) => r.synced === 0).length;

  return (
    <div className="space-y-5">
      {/* Emergency Call Strip */}
      <div className="rounded-2xl border border-rose-500/40 bg-rose-950/30 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <Radio className="mt-0.5 h-6 w-6 shrink-0 text-rose-400" />
          <div>
            <h2 className="text-lg font-bold text-rose-100">{strings.sosTitle}</h2>
            <p className="mt-1 text-sm text-rose-200/80">{strings.sosBanner}</p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {EMERGENCY_NUMBERS.map((em) => (
            <a
              key={em.number}
              href={`tel:${em.number}`}
              className="flex items-center justify-between rounded-xl border border-rose-500/30 bg-slate-900/90 px-4 py-3 transition hover:border-rose-400 hover:bg-rose-950/50"
            >
              <div>
                <div className="text-xl font-black tracking-tight text-rose-400">{em.number}</div>
                <div className="text-sm font-semibold text-white">{em.label}</div>
                <div className="text-xs text-slate-400">{em.desc}</div>
              </div>
              <PhoneCall className="h-5 w-5 shrink-0 text-rose-400" />
            </a>
          ))}
        </div>
      </div>

      {/* Visual SOS / Morse Beacon (from sos-signal) */}
      <div
        className={`rounded-2xl border p-5 transition-colors duration-75 ${
          flashLit
            ? 'border-white bg-rose-600 text-white shadow-2xl shadow-rose-500/50'
            : 'border-slate-800 bg-slate-900/80 text-slate-100'
        }`}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-rose-300">
              <Flashlight className="h-4 w-4" />
              <span>Visual & Audio Distress Beacon</span>
            </div>
            <div className="mt-1 font-mono text-2xl font-black tracking-[0.25em]">
              · · · — — — · · ·
            </div>
            <p className={`mt-1 text-xs ${flashLit ? 'text-rose-100' : 'text-slate-400'}`}>
              Universal 3-short, 3-long, 3-short SOS signal. Aim screen or whistle 3 blasts every minute.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setBeepEnabled((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                beepEnabled
                  ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                  : 'border-slate-700 bg-slate-800 text-slate-300'
              }`}
            >
              <Volume2 className="h-4 w-4" />
              {strings.soundToggle}: {beepEnabled ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => setFlashing((v) => !v)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
                flashing
                  ? 'bg-slate-950 text-white ring-2 ring-white'
                  : 'bg-rose-600 text-white hover:bg-rose-500'
              }`}
            >
              <Flashlight className="h-4 w-4" />
              {flashing ? strings.flasherStop : strings.flasherStart}
            </button>
          </div>
        </div>
      </div>

      {/* Offline-Capable Citizen Report Form */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-white">{strings.reportTitle}</h3>
            <p className="text-xs text-slate-400">{strings.reportSub}</p>
          </div>
          {pendingCount > 0 && (
            <button
              type="button"
              onClick={handleManualSync}
              disabled={!isOnline || syncing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-300 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
              Sync {pendingCount} Queued
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {REPORT_TYPES.map((rt) => (
              <button
                key={rt.value}
                type="button"
                onClick={() => setReportType(rt.value)}
                className={`rounded-xl border px-3 py-2.5 text-left text-xs font-bold transition ${
                  reportType === rt.value
                    ? `${rt.color} ring-2 ring-white/40`
                    : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700'
                }`}
              >
                {rt.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">Ward / Location</label>
              <select
                value={ward}
                onChange={(e) => setWard(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-sky-500 focus:outline-none"
              >
                {Object.keys(WARD_COORDINATES).map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-end">
              <button
                type="button"
                onClick={handleCaptureGps}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-xs font-semibold text-slate-200 hover:border-sky-500"
              >
                <MapPin className="h-4 w-4 text-sky-400" />
                {gpsCoords
                  ? `GPS Locked: ${gpsCoords.lat}, ${gpsCoords.lng}`
                  : 'Attach Offline GPS Coordinates'}
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-400">
              Short Ground Note (water depth, stranded persons, blocked street)
            </label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g., Underpass flooded near ITO Gate 2, 3 bikes stranded..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-sky-400"
            >
              <Send className="h-4 w-4" />
              {strings.reportSubmit}
            </button>

            {submitBanner && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  submitBanner.type === 'offline'
                    ? 'bg-amber-500/20 text-amber-300'
                    : 'bg-emerald-500/20 text-emerald-300'
                }`}
              >
                {submitBanner.type === 'offline' ? (
                  <Clock className="h-3.5 w-3.5" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
                {submitBanner.text}
              </span>
            )}
          </div>
        </form>

        {/* Local IndexedDB Queue History */}
        {localReports.length > 0 && (
          <div className="mt-5 border-t border-slate-800 pt-4">
            <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
              Your Recent Ground Reports (IndexedDB)
            </h4>
            <div className="space-y-2">
              {localReports.slice(0, 5).map((rep) => (
                <div
                  key={rep.localId || rep.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-bold text-white">{rep.report_type}</span>
                    <span className="mx-1.5 text-slate-600">•</span>
                    <span className="text-slate-300">{rep.ward}</span>
                    {rep.note && <div className="mt-0.5 text-slate-400">{rep.note}</div>}
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 font-semibold ${
                      rep.synced === 0
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'bg-emerald-500/20 text-emerald-300'
                    }`}
                  >
                    {rep.synced === 0 ? strings.queuedLabel : strings.syncedLabel}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
