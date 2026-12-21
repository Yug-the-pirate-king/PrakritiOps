import { useEffect, useState } from 'react';
import { MapPin, Send, Clock, Check, RefreshCw } from 'lucide-react';

const TYPES = [
  'ROAD_FLOODED',
  'UNDERPASS_FLOODED',
  'TREE_FALLEN',
  'HEAT_ILLNESS',
  'WATER_SHORTAGE',
  'SMOKE_FIRE',
];
const TYPE_EMOJI = {
  ROAD_FLOODED: '🌊',
  UNDERPASS_FLOODED: '🚧',
  TREE_FALLEN: '🌳',
  HEAT_ILLNESS: '🥵',
  WATER_SHORTAGE: '🚱',
  SMOKE_FIRE: '🔥',
  IM_SAFE: '✅',
};

export default function ReportTab({ s, lang, role, region, defaultWard, queue, online, userCoords = null }) {
  const { reports, pending, addReport, syncNow } = queue;
  const [type, setType] = useState('ROAD_FLOODED');
  const [ward, setWard] = useState(defaultWard || '');
  const [note, setNote] = useState('');
  const [loc, setLoc] = useState(() =>
    userCoords ? { lat: userCoords.lat, lng: userCoords.lng } : null,
  );
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (userCoords && !loc) {
      setLoc({ lat: userCoords.lat, lng: userCoords.lng });
    }
  }, [userCoords, loc]);

  function getLocation() {
    if (!navigator.geolocation) return setLoc('error');
    setLoc('loading');
    navigator.geolocation.getCurrentPosition(
      (p) => setLoc({ lat: +p.coords.latitude.toFixed(5), lng: +p.coords.longitude.toFixed(5) }),
      () => setLoc('error'),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  }

  async function submit(e) {
    e.preventDefault();
    await addReport({
      type,
      region,
      ward: ward.trim(),
      note: note.trim(),
      lat: loc && typeof loc === 'object' ? loc.lat : null,
      lng: loc && typeof loc === 'object' ? loc.lng : null,
      role,
      language: lang,
    });
    setNote('');
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  }

  return (
    <div className="space-y-4">
      <form
        onSubmit={submit}
        className="space-y-3.5 rounded-3xl border border-slate-200 bg-white p-4 text-slate-900 shadow-sm"
      >
        <div>
          <h2 className="text-base font-extrabold text-slate-900">{s.reportTitle}</h2>
          <p className="text-xs text-slate-500">{s.reportHint}</p>
        </div>

        <fieldset>
          <legend className="mb-2 text-xs font-bold text-slate-700">{s.hazardType}</legend>
          <div className="grid grid-cols-2 gap-2">
            {TYPES.map((tp) => (
              <button
                type="button"
                key={tp}
                onClick={() => setType(tp)}
                aria-pressed={type === tp}
                className={`flex min-h-12 items-center gap-2 rounded-2xl border px-3 py-2.5 text-left text-xs font-bold transition ${
                  type === tp
                    ? 'border-blue-700 bg-blue-50 text-blue-950 ring-1 ring-blue-700'
                    : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100'
                }`}
              >
                <span className="text-base" aria-hidden>
                  {TYPE_EMOJI[tp]}
                </span>
                {s.types[tp]}
              </button>
            ))}
          </div>
        </fieldset>

        <label className="block">
          <span className="mb-1 block text-xs font-bold text-slate-700">{s.ward}</span>
          <input
            value={ward}
            onChange={(e) => setWard(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium text-slate-900 outline-none focus:border-blue-500 focus:bg-white"
          />
        </label>

        <label className="block">
          <span className="mb-1 block text-xs font-bold text-slate-700">{s.note}</span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            placeholder={s.notePlaceholder}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-500 focus:bg-white"
          />
        </label>

        <button
          type="button"
          onClick={getLocation}
          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-100"
        >
          <MapPin size={15} className="text-blue-700" aria-hidden="true" />
          {loc && typeof loc === 'object'
            ? s.locationAdded
            : loc === 'error'
            ? s.locationFailed
            : loc === 'loading'
            ? '…'
            : s.addLocation}
        </button>

        <button
          type="submit"
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-blue-700 px-4 py-3 text-sm font-extrabold text-white shadow-md shadow-blue-700/20 transition hover:bg-blue-800 active:scale-[.99]"
        >
          <Send size={16} aria-hidden="true" /> {s.submit}
        </button>
        {saved && (
          <p role="status" aria-live="polite" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900">
            ✓ {s.saved}
          </p>
        )}
      </form>

      <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900">{s.myReports}</h3>
          {pending > 0 && online && (
            <button
              type="button"
              onClick={syncNow}
              className="inline-flex min-h-10 items-center gap-1 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-bold text-white"
            >
              <RefreshCw size={12} aria-hidden="true" /> {s.syncNow}
            </button>
          )}
        </div>

        {reports.length === 0 ? (
          <p className="text-xs text-slate-500">No ground reports submitted yet.</p>
        ) : (
          <ul className="space-y-2">
            {reports.slice(0, 6).map((r) => (
              <li
                key={r.localId || r.client_id}
                className="flex items-center justify-between gap-2 rounded-2xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-bold text-slate-900">
                    {TYPE_EMOJI[r.type] || '📍'} {s.types[r.type] || r.type}
                  </div>
                  <div className="truncate text-slate-600">
                    {r.ward}
                    {r.note ? ` — ${r.note}` : ''}
                  </div>
                </div>
                <span
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    r.status === 'SENT'
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {r.status === 'SENT' ? <Check size={11} /> : <Clock size={11} />}
                  {r.status === 'SENT' ? s.sent : s.queued}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
