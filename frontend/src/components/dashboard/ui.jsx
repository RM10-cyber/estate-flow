import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Modal from '../ui/Modal';
import Spinner from '../ui/Spinner';
import RollText from '../layout/RollText';

/* Small building blocks shared by the three dashboards. */

const TONES = {
  requested: 'bg-[#fff4d6] text-[#7a5a00]',
  new: 'bg-[#fff4d6] text-[#7a5a00]',
  pending: 'bg-[#fff4d6] text-[#7a5a00]',
  confirmed: 'bg-[#dff3e2] text-[#1d6b2c]',
  paid: 'bg-[#dff3e2] text-[#1d6b2c]',
  contacted: 'bg-[#e1ecfb] text-[#1d4f8f]',
  completed: 'bg-ink text-white',
  closed: 'bg-ink text-white',
  declined: 'bg-[#fbe2e2] text-[#9b1c1c]',
  failed: 'bg-[#fbe2e2] text-[#9b1c1c]',
  cancelled: 'bg-[#e7e6e2] text-[#6b6a67]',
  'for-sale': 'bg-white text-ink border border-mute-light',
  'for-rent': 'bg-white text-ink border border-mute-light',
  sold: 'bg-ink text-white',
  rented: 'bg-ink text-white',
  admin: 'bg-ink text-white',
  agent: 'bg-[#e1ecfb] text-[#1d4f8f]',
  user: 'bg-white text-ink border border-mute-light',
};

export function Badge({ value, label }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-pill px-[10px] py-[5px] text-[10px] uppercase leading-none ${TONES[value] || 'bg-white text-ink'}`}>
      {label || String(value).replace('-', ' ')}
    </span>
  );
}

export function Panel({ title, action, children, className = '' }) {
  return (
    <div className={`bg-white p-[20px] sm:p-[28px] ${className}`}>
      {(title || action) && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          {title && <h2 className="label text-[#8a8986]">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </div>
  );
}

export function StatCard({ label, value, sub }) {
  return (
    <div className="bg-white p-[20px] sm:p-[24px]">
      <p className="label text-[#8a8986]">{label}</p>
      <p className="mt-4 font-display text-[34px] font-[560] leading-none lg:text-[44px]">{value}</p>
      {sub && <p className="mt-3 text-[13px] text-[#6b6a67]">{sub}</p>}
    </div>
  );
}

export function Empty({ title, text, to, cta }) {
  return (
    <div className="flex flex-col items-center bg-white px-6 py-16 text-center">
      <p className="font-display text-[26px] font-[560] leading-tight">{title}</p>
      {text && <p className="mt-3 max-w-[420px] font-serif text-[16px] italic text-[#6b6a67]">{text}</p>}
      {to && <Link to={to} className="btn btn-solid mt-8"><RollText text={cta} /></Link>}
    </div>
  );
}

export function LoadingBlock() {
  return <div className="flex items-center justify-center gap-3 bg-white py-16 text-[14px] text-[#6b6a67]"><Spinner size={16} /> Loading…</div>;
}

export function ErrorBlock({ message, onRetry }) {
  return (
    <div className="flex flex-col items-center bg-white px-6 py-14 text-center" role="alert">
      <p className="text-[15px]">{message}</p>
      {onRetry && <button type="button" onClick={onRetry} className="btn btn-outline mt-6">Try again</button>}
    </div>
  );
}

export function SmallButton({ tone = 'outline', busy, children, ...props }) {
  const cls = {
    solid: 'bg-ink text-white border border-ink',
    outline: 'border border-mute-light text-ink hover:border-ink',
    danger: 'border border-[#f0c4c4] text-[#9b1c1c] hover:border-[#9b1c1c]',
  }[tone];
  return (
    <button type="button" disabled={busy || props.disabled} {...props}
      className={`inline-flex h-[34px] items-center gap-2 whitespace-nowrap rounded-pill px-[14px] text-[11px] uppercase transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${cls} ${props.className || ''}`}>
      {busy && <Spinner size={11} />}{children}
    </button>
  );
}

/* Confirmation dialog with an optional note field (decline reason, cancel reason...). */
export function ConfirmDialog({ open, title, text, confirmLabel = 'Confirm', danger, withNote, notePlaceholder, onConfirm, onClose }) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setNote(''); setBusy(false); } }, [open]);
  const go = async () => {
    setBusy(true);
    try { await onConfirm(note.trim()); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title={title} subtitle={text}>
      {withNote && (
        <label className="block">
          <span className="label text-[#8a8986]">Note (optional)</span>
          <textarea className="field mt-[10px]" maxLength={500} value={note} placeholder={notePlaceholder} onChange={(e) => setNote(e.target.value)} />
        </label>
      )}
      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" onClick={onClose} className="btn btn-outline">Keep it</button>
        <button type="button" onClick={go} disabled={busy} className={`btn text-white ${danger ? 'bg-[rgb(200,40,40)]' : 'bg-ink'}`}>
          {busy && <Spinner size={13} />} {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

/* Hook: load a list and reload on demand. */
export function useLoader(fn, deps = []) {
  const [state, setState] = useState({ data: null, loading: true, error: null, meta: null });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    fn()
      .then((r) => alive && setState({ data: r.data.data, meta: r.data.pagination || null, loading: false, error: null }))
      .catch((err) => alive && setState({ data: null, meta: null, loading: false, error: err?.response?.data?.message || 'Could not load data. Please try again.' }));
    return () => { alive = false; };
  }, [tick, ...deps]); // eslint-disable-line react-hooks/exhaustive-deps
  return { ...state, reload: () => setTick((t) => t + 1), setData: (d) => setState((s) => ({ ...s, data: typeof d === 'function' ? d(s.data) : d })) };
}

export const fmtDate = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
export const fmtDay = (ymd) => new Date(`${ymd}T12:00:00+03:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
