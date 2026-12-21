import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Car,
  CheckCircle2,
  Droplets,
  Home,
  Languages,
  MapPin,
  ShieldAlert,
  Square,
  Volume2,
} from 'lucide-react';
import { getLiveAlerts } from '../api/client';
import { ensureSeededShelters } from '../db/offlineDb';
import { CITIZEN_STRINGS } from './i18n';
import SosToolkit from './SosToolkit';

export default function CitizenApp({ isOnline, onQueueChanged }) {
  const [role, setRole] = useState('resident'); // 'resident' | 'commuter'
  const [lang, setLang] = useState('en'); // 'en' | 'hi' | 'mr'
  const [regionFilter, setRegionFilter] = useState('all'); // 'all' | 'delhi' | 'north_maharashtra'
  const [activeTab, setActiveTab] = useState('actions'); // 'actions' | 'sos'
  const [alerts, setAlerts] = useState([]);
  const [dataSource, setDataSource] = useState('LOADING');
  const [shelters, setShelters] = useState([]);
  const [speakingId, setSpeakingId] = useState(null);

  const strings = CITIZEN_STRINGS[lang];

  const loadData = async () => {
    const [{ alerts: fetched, source }, cachedShelters] = await Promise.all([
      getLiveAlerts(),
      ensureSeededShelters(),
    ]);
    setAlerts(fetched);
    setDataSource(source);
    setShelters(cachedShelters);
  };

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 12000);
    return () => {
      clearInterval(interval);
      if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, [isOnline]);

  const getStepsForAlert = (alert) => {
    if (lang === 'hi') {
      if (role === 'resident' && alert.hindi_resident_steps?.length) return alert.hindi_resident_steps;
      if (role === 'commuter' && alert.hindi_commuter_steps?.length) return alert.hindi_commuter_steps;
    }
    if (lang === 'mr') {
      if (role === 'resident' && alert.marathi_resident_steps?.length) return alert.marathi_resident_steps;
      if (role === 'commuter' && alert.marathi_commuter_steps?.length) return alert.marathi_commuter_steps;
    }
    return role === 'resident' ? alert.resident_steps || [] : alert.commuter_steps || [];
  };

  const getSummaryForAlert = (alert) => {
    if (lang === 'hi' && alert.hindi_summary) return alert.hindi_summary;
    if (lang === 'mr' && alert.marathi_summary) return alert.marathi_summary;
    return (
      alert.english_summary ||
      `${alert.hazard_type} active for ${alert.ward}. Follow these 3 verified steps.`
    );
  };

  const handleSpeak = (alert) => {
    if (!('speechSynthesis' in window)) return;
    if (speakingId === alert.thread_id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }

    window.speechSynthesis.cancel();
    const steps = getStepsForAlert(alert).slice(0, 3);
    const summary = getSummaryForAlert(alert).replace(
      /Draft translation\s*[—-]\s*pending review by a native speaker\.?/gi,
      ''
    ).trim();
    const textToRead = `${alert.ward}. ${summary}. ${steps.map((s, i) => `${i + 1}. ${s}`).join('. ')}`;

    const utterance = new SpeechSynthesisUtterance(textToRead);
    utterance.lang = strings.speechLang;
    utterance.rate = 0.95;

    const voices = window.speechSynthesis.getVoices();
    const matchedVoice = voices.find((v) => v.lang.toLowerCase().startsWith(lang));
    if (matchedVoice) utterance.voice = matchedVoice;

    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);

    setSpeakingId(alert.thread_id);
    window.speechSynthesis.speak(utterance);
  };

  const filteredAlerts = alerts.filter(
    (a) => regionFilter === 'all' || a.region === regionFilter
  );
  const filteredShelters = shelters.filter(
    (s) => regionFilter === 'all' || s.region === regionFilter
  );

  return (
    <div className="mx-auto max-w-4xl px-4 py-5 pb-16">
      {/* Role & Language Control Card */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4 shadow-lg">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-black tracking-tight text-white">{strings.headerTitle}</h1>
            <p className="text-xs text-slate-400">
              {strings.headerSub} •{' '}
              <span className="font-semibold text-sky-400">
                {dataSource === 'INDEXEDDB_CACHE' ? 'Offline IndexedDB Cache' : dataSource === 'LIVE_API' ? 'Live FastAPI Feed' : 'Cached Local Feed'}
              </span>
            </p>
          </div>

          {/* 1-Tap Language Toggle */}
          <div className="flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-950 p-1">
            <Languages className="ml-2 h-4 w-4 text-slate-400" />
            {[
              { code: 'en', label: 'EN' },
              { code: 'hi', label: 'हिंदी' },
              { code: 'mr', label: 'मराठी' },
            ].map((item) => (
              <button
                key={item.code}
                type="button"
                onClick={() => setLang(item.code)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  lang === item.code
                    ? 'bg-sky-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Role Switcher + Region Filter + Sub-Tab */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setRole('resident')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                role === 'resident'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'border border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-600'
              }`}
            >
              <Home className="h-3.5 w-3.5" />
              {strings.roleResident}
            </button>
            <button
              type="button"
              onClick={() => setRole('commuter')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                role === 'commuter'
                  ? 'bg-amber-400 text-slate-950'
                  : 'border border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-600'
              }`}
            >
              <Car className="h-3.5 w-3.5" />
              {strings.roleCommuter}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <select
              aria-label="Filter region"
              value={regionFilter}
              onChange={(e) => setRegionFilter(e.target.value)}
              className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-200 focus:border-sky-500 focus:outline-none"
            >
              <option value="all">{strings.regionAll}</option>
              <option value="delhi">{strings.regionDelhi}</option>
              <option value="north_maharashtra">{strings.regionMh}</option>
            </select>

            <div className="flex rounded-xl border border-slate-800 bg-slate-950 p-1">
              <button
                type="button"
                onClick={() => setActiveTab('actions')}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  activeTab === 'actions'
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {strings.tabActions}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('sos')}
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  activeTab === 'sos'
                    ? 'bg-rose-600 text-white'
                    : 'text-rose-400 hover:text-rose-300'
                }`}
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                {strings.tabSos}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="mt-5">
        {activeTab === 'sos' ? (
          <SosToolkit strings={strings} isOnline={isOnline} onQueueChanged={onQueueChanged} />
        ) : (
          <div className="space-y-5">
            {filteredAlerts.length === 0 ? (
              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-8 text-center text-sm text-slate-400">
                No active alerts for this region yet. All cached alerts remain available offline.
              </div>
            ) : (
              filteredAlerts.map((alert) => {
                const isEmergency = alert.severity_tier === 'EMERGENCY' || alert.status === 'APPROVED';
                const steps = getStepsForAlert(alert).slice(0, 3);
                const isSpeaking = speakingId === alert.thread_id;

                return (
                  <article
                    key={alert.thread_id}
                    className={`overflow-hidden rounded-2xl border shadow-xl ${
                      isEmergency
                        ? 'border-rose-500/50 bg-slate-900'
                        : 'border-amber-500/40 bg-slate-900'
                    }`}
                  >
                    {/* High-Contrast Severity Header */}
                    <div
                      className={`flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 ${
                        isEmergency ? 'bg-rose-600/20' : 'bg-amber-500/15'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <AlertTriangle
                          className={`h-5 w-5 ${isEmergency ? 'text-rose-400' : 'text-amber-400'}`}
                        />
                        <div>
                          <div className="text-xs font-bold uppercase tracking-wider text-slate-300">
                            {alert.ward}
                          </div>
                          <h2 className="text-base font-extrabold text-white">
                            {alert.hazard_type}
                          </h2>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${
                            alert.status === 'APPROVED'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-sky-500/20 text-sky-300'
                          }`}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {alert.status === 'APPROVED' ? strings.verifiedHuman : strings.autoRoutine}
                        </span>

                        <button
                          type="button"
                          onClick={() => handleSpeak(alert)}
                          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                            isSpeaking
                              ? 'bg-rose-500 text-white'
                              : 'bg-sky-500 text-slate-950 hover:bg-sky-400'
                          }`}
                        >
                          {isSpeaking ? (
                            <>
                              <Square className="h-3.5 w-3.5 fill-current" />
                              {strings.stopBtn}
                            </>
                          ) : (
                            <>
                              <Volume2 className="h-4 w-4" />
                              {strings.listenBtn}
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Localized Summary */}
                    <div className="border-b border-slate-800 bg-slate-950/60 px-5 py-3 text-sm leading-relaxed text-slate-200">
                      {getSummaryForAlert(alert)}
                    </div>

                    {/* Panic-Proof 3-Step Checklist */}
                    <div className="p-5">
                      <div className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
                        {role === 'resident'
                          ? strings.stepsHeadingResident
                          : strings.stepsHeadingCommuter}
                      </div>
                      <ol className="space-y-2.5">
                        {steps.map((step, idx) => (
                          <li
                            key={idx}
                            className="flex items-start gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3.5"
                          >
                            <span
                              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-black ${
                                isEmergency
                                  ? 'bg-rose-500 text-white'
                                  : 'bg-amber-400 text-slate-950'
                              }`}
                            >
                              {idx + 1}
                            </span>
                            <span className="text-sm font-medium leading-snug text-white">
                              {step}
                            </span>
                          </li>
                        ))}
                      </ol>
                    </div>
                  </article>
                );
              })
            )}

            {/* Offline-Cached Shelters Directory */}
            <section className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Building2 className="h-5 w-5 text-emerald-400" />
                  <div>
                    <h3 className="text-base font-bold text-white">{strings.sheltersTitle}</h3>
                    <p className="text-xs text-slate-400">{strings.sheltersSub}</p>
                  </div>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {filteredShelters.map((s) => (
                  <div
                    key={s.id}
                    className="rounded-xl border border-slate-800 bg-slate-950/80 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-white">{s.name}</div>
                        <div className="text-xs font-medium text-sky-400">{s.type}</div>
                      </div>
                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
                        Cap {s.capacity}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-400">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                      <span>{s.address}</span>
                    </div>
                    <div className="mt-2 flex items-center gap-3 text-[11px] font-semibold text-slate-300">
                      {s.waterAvailable && (
                        <span className="inline-flex items-center gap-1 text-sky-300">
                          <Droplets className="h-3 w-3" /> Drinking Water
                        </span>
                      )}
                      {s.medicalAid && (
                        <span className="inline-flex items-center gap-1 text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" /> ORS & First Aid
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
