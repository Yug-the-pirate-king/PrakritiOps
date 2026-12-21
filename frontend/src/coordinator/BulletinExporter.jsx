import { useRef, useState } from 'react';
import { Check, Copy, Inbox, MessageSquareText } from 'lucide-react';

const EXPORTABLE = new Set(['APPROVE', 'APPROVED', 'EDIT', 'EDIT_APPROVED', 'EDITED_AND_APPROVED', 'AUTO_PUBLISHED']);
const REJECTED_ACTIONS = new Set(['REJECT', 'REJECTED']);

const idOf = (item) => item.id || item.thread_id;
const hasId = (id) => id !== undefined && id !== null && String(id).trim() !== '';

const instructionsFrom = (item) => {
  const edited = String(item.edited_text ?? '').trim();
  if (edited) return edited;
  return (Array.isArray(item.steps) ? item.steps : [])
    .map((step) => String(step ?? '').trim())
    .filter(Boolean)
    .map((step, i) => `${i + 1}. ${step}`)
    .join('\n');
};

const buildMessage = (item, instructions) =>
  [
    `*PRAKRITIOPS VERIFIED ALERT — ${item.ward || 'Ward'}*`,
    `Hazard: *${item.alert_title || 'Climate Hazard'}*`,
    '',
    '*Action Steps (Residents):*',
    instructions,
    item.hindi_summary ? `\n*हिंदी संदेश:*\n${item.hindi_summary}` : null,
    item.marathi_summary ? `\n*मराठी संदेश:*\n${item.marathi_summary}` : null,
    '',
    'Emergency Helplines: *112* | NDMA: *1078* | Ambulance: *108*',
    `Coordinator: ${item.coordinator_name || 'Verified'}`,
    item.time ? `Time: ${item.time}` : null,
    idOf(item) ? `Ref: ${idOf(item)}` : null,
  ]
    .filter((line) => line !== null)
    .join('\n');

function MessageEditor({ initialText }) {
  const [text, setText] = useState(initialText);
  const [status, setStatus] = useState(null);
  const area = useRef(null);

  const fallbackCopy = () => {
    if (!area.current) return false;
    area.current.focus();
    area.current.select();
    try {
      return document.execCommand('copy');
    } catch {
      return false;
    }
  };

  const copy = async () => {
    setStatus(null);
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(text);
      setStatus('copied');
      setTimeout(() => setStatus(null), 2500);
    } catch {
      setStatus(fallbackCopy() ? 'copied' : 'failed');
    }
  };

  return (
    <div className="space-y-3">
      <div>
        <label className="mb-1.5 block text-xs font-semibold text-slate-700" htmlFor="be-message">
          WhatsApp Bulletin (editable before copy)
        </label>
        <textarea
          id="be-message"
          ref={area}
          rows={11}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setStatus(null);
          }}
          className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-3.5 font-sans text-sm leading-relaxed text-slate-800 outline-none transition focus:border-emerald-500 focus:bg-white"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={copy}
          disabled={!text.trim()}
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-45"
        >
          {status === 'copied' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {status === 'copied' ? 'Copied!' : 'Copy WhatsApp Bulletin'}
        </button>

        {status === 'copied' && (
          <span role="status" className="text-xs font-semibold text-emerald-700">
            Copied to clipboard for RWA / Panchayat sharing
          </span>
        )}
        {status === 'failed' && (
          <span role="status" className="text-xs font-semibold text-rose-600">
            Copy failed — select text and press Ctrl+C
          </span>
        )}
      </div>
    </div>
  );
}

export default function BulletinExporter({ bulletins = [] }) {
  const [selectedKey, setSelectedKey] = useState('');
  const source = Array.isArray(bulletins) ? bulletins : [];

  const rejected = new Set(
    source.filter((b) => REJECTED_ACTIONS.has(b?.action)).map(idOf).filter(hasId)
  );

  const options = source
    .filter((b) => b && EXPORTABLE.has(b.action) && !rejected.has(idOf(b)))
    .map((b, i) => ({ ...b, key: `${idOf(b) || i}-${b.time || ''}-${b.action}` }));

  const selected = options.find((b) => b.key === selectedKey) || options[0];
  const instructions = selected ? instructionsFrom(selected) : '';
  const message = instructions ? buildMessage(selected, instructions) : '';

  return (
    <section
      className="rounded-3xl border border-slate-200/90 bg-white p-4 shadow-sm sm:p-5"
      aria-labelledby="be-title"
    >
      <div className="mb-4 flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-emerald-200 bg-emerald-50 text-emerald-700">
          <MessageSquareText className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h2 id="be-title" className="text-lg font-bold text-slate-900">
            Shareable bulletin
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Review and copy an approved community update.
          </p>
        </div>
      </div>

      {!selected ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center">
          <Inbox className="h-7 w-7 text-slate-400" aria-hidden="true" />
          <p className="mt-3 text-sm font-semibold text-slate-800">No approved bulletins yet</p>
          <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500">
            Approve or edit an alert in the Approval Queue to generate a bulletin.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="be-select">
              Approved / Published Alert ({options.length})
            </label>
            <select
              id="be-select"
              value={selected.key}
              onChange={(e) => setSelectedKey(e.target.value)}
              className="min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-semibold text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white"
            >
              {options.map((b) => (
                <option key={b.key} value={b.key}>
                  {[b.alert_title, b.ward].filter(Boolean).join(' — ')}
                </option>
              ))}
            </select>
          </div>

          {!instructions ? (
            <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700" role="alert">
              Selected alert has no action instructions. Edit and approve it in the queue first.
            </p>
          ) : (
            <MessageEditor key={`${selected.key}\n${message}`} initialText={message} />
          )}
        </div>
      )}
    </section>
  );
}
