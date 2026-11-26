import { useState } from 'react';
import { Link } from 'react-router-dom';
import Pagination from '../ui/Pagination';
import Modal from '../ui/Modal';
import MpesaPay from '../payment/MpesaPay';
import { useToast } from '../../context/ToastContext';
import { parseError, viewingApi } from '../../services/api';
import { formatKES } from '../../utils/format';
import { Badge, ConfirmDialog, Empty, ErrorBlock, LoadingBlock, SmallButton, fmtDay, useLoader } from './ui';

const FILTERS = [
  ['', 'All'],
  ['requested', 'Requested'],
  ['confirmed', 'Confirmed'],
  ['completed', 'Completed'],
  ['declined,cancelled', 'Declined / cancelled'],
];

/* Viewings for any role. The server scopes the list (user: own, agent: theirs, admin: all).
   mode 'user' -> cancel; mode 'agent'/'admin' -> confirm, decline, complete. */
export default function ViewingsList({ mode, onChange }) {
  const toast = useToast();
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState(null); // { viewing, action }
  const [paying, setPaying] = useState(null); // viewing being paid
  const list = useLoader(() => viewingApi.list({ page, limit: 10, ...(status && { status }) }), [page, status]);

  const act = async (viewing, action, note) => {
    try {
      if (action === 'cancel') await viewingApi.cancel(viewing._id, note);
      else await viewingApi.setStatus(viewing._id, action, note);
      const done = { cancel: 'cancelled', confirmed: 'confirmed', declined: 'declined', completed: 'marked as completed' }[action];
      toast.success(`Viewing ${done}. ${mode === 'user' ? 'The agent' : 'The client'} has been emailed.`);
      setDialog(null);
      list.reload();
      onChange?.();
    } catch (err) {
      toast.error(parseError(err).message);
      setDialog(null);
      list.reload();
    }
  };

  const now = Date.now();
  const unpaid = (v) => v.fee?.amount > 0 && v.fee.paymentStatus !== 'paid';
  const actionsFor = (v) => {
    const future = new Date(v.startsAt).getTime() > now;
    if (mode === 'user') {
      const a = [];
      if (v.status === 'requested' && future && unpaid(v)) a.push('pay');
      if (['requested', 'confirmed'].includes(v.status) && future) a.push('cancel');
      return a;
    }
    const a = [];
    if (v.status === 'requested' && future && !unpaid(v)) a.push('confirmed');
    if (v.status === 'confirmed' && !future) a.push('completed');
    if (['requested', 'confirmed'].includes(v.status)) a.push('declined');
    return a;
  };

  const DIALOG = {
    cancel: { title: 'Cancel this viewing?', confirmLabel: 'Cancel viewing', danger: true, withNote: true, notePlaceholder: 'Reason (shared with the agent)' },
    confirmed: { title: 'Confirm this viewing?', confirmLabel: 'Confirm viewing', withNote: true, notePlaceholder: 'e.g. Meet at the gate, ask for the caretaker' },
    declined: { title: 'Decline this viewing?', confirmLabel: 'Decline', danger: true, withNote: true, notePlaceholder: 'Reason (shared with the client)' },
    completed: { title: 'Mark as completed?', confirmLabel: 'Mark completed' },
  };
  const BTN = { pay: ['Pay fee', 'solid'], cancel: ['Cancel', 'danger'], confirmed: ['Confirm', 'solid'], declined: ['Decline', 'danger'], completed: ['Completed', 'outline'] };

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter viewings">
        {FILTERS.map(([v, l]) => (
          <button key={l} type="button" aria-pressed={status === v} onClick={() => { setStatus(v); setPage(1); }}
            className={`h-[32px] rounded-pill border px-[14px] text-[11px] uppercase ${status === v ? 'border-ink bg-ink text-white' : 'border-mute-light hover:border-ink'}`}>
            {l}
          </button>
        ))}
      </div>

      {list.loading && !list.data ? <LoadingBlock /> : list.error ? <ErrorBlock message={list.error} onRetry={list.reload} /> : !list.data?.length ? (
        mode === 'user'
          ? <Empty title="No viewings yet" text={status ? 'Nothing with this status.' : 'Find a home you like and book a time to see it.'} to={status ? undefined : '/properties'} cta="Browse properties" />
          : <Empty title="No viewings" text={status ? 'Nothing with this status.' : 'Viewing requests for your listings will appear here.'} />
      ) : (
        <ul className={`flex flex-col gap-[6px] transition-opacity ${list.loading ? 'opacity-60' : ''}`}>
          {list.data.map((v) => {
            const p = v.property || {};
            const other = mode === 'user' ? v.agent : v.user;
            const acts = actionsFor(v);
            return (
              <li key={v._id} className="grid gap-4 bg-white p-[16px] sm:grid-cols-[96px_1fr_auto] sm:items-center sm:p-[20px]" data-testid="viewing-row">
                <Link to={p._id ? `/properties/${p._id}` : '#'} className="hidden sm:block">
                  <img src={p.images?.[0] || '/images/properties/property-01.jpg'} alt="" className="aspect-[4/3] w-[96px] object-cover" />
                </Link>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge value={v.status} />
                    {v.fee?.amount > 0 && (
                      <Badge
                        value={v.fee.paymentStatus === 'paid' ? 'paid' : v.fee.paymentStatus === 'failed' ? 'failed' : 'pending'}
                        label={`Fee ${formatKES(v.fee.amount)} · ${{ paid: 'paid', failed: 'payment failed', pending: 'unpaid' }[v.fee.paymentStatus] || v.fee.paymentStatus}`}
                      />
                    )}
                  </div>
                  <p className="mt-3 text-[17px] leading-tight">
                    {p._id ? <Link to={`/properties/${p._id}`} className="hover:underline">{p.title}</Link> : <span className="text-[#8a8986]">Property removed</span>}
                  </p>
                  <p className="mt-1 text-[14px]">
                    <strong className="font-semibold">{fmtDay(v.date)}</strong> · {v.timeSlot}
                    {p.city && <span className="text-[#8a8986]"> · {p.address}, {p.city}</span>}
                  </p>
                  {other && (
                    <p className="mt-1 text-[13px] text-[#6b6a67]">
                      {mode === 'user' ? 'Agent' : 'Client'}: {other.name} · <a className="hover:underline" href={`mailto:${other.email}`}>{other.email}</a>
                      {other.phone && <> · <a className="hover:underline" href={`tel:${other.phone.replace(/\s/g, '')}`}>{other.phone}</a></>}
                    </p>
                  )}
                  {v.message && <p className="mt-2 font-serif text-[14px] italic text-[#6b6a67]">“{v.message}”</p>}
                  {v.statusNote && <p className="mt-1 text-[13px] text-[#6b6a67]">Note: {v.statusNote}</p>}
                  {v.fee?.paymentStatus === 'paid' && v.fee.mpesa?.receiptNumber && (
                    <p className="mt-1 text-[12px] text-[#6b6a67]" data-testid="receipt">M-Pesa receipt <span className="font-mono">{v.fee.mpesa.receiptNumber}</span></p>
                  )}
                  {mode !== 'user' && v.status === 'requested' && unpaid(v) && (
                    <p className="mt-1 text-[12px] text-[#7a5a00]">Waiting for the client to pay the viewing fee before you can confirm.</p>
                  )}
                  {mode === 'user' && v.status === 'requested' && unpaid(v) && (
                    <p className="mt-1 text-[12px] text-[#7a5a00]">Pay the viewing fee to send this request to the agent. Unpaid bookings are released after 30 minutes.</p>
                  )}
                </div>
                {acts.length > 0 && (
                  <div className="flex flex-wrap gap-2 sm:justify-end">
                    {acts.map((a) => (
                      <SmallButton key={a} tone={BTN[a][1]} onClick={() => (a === 'pay' ? setPaying(v) : setDialog({ viewing: v, action: a }))}>{BTN[a][0]}</SmallButton>
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {list.meta?.pages > 1 && <div className="mt-8"><Pagination page={page} pages={list.meta.pages} onChange={setPage} /></div>}

      <Modal open={Boolean(paying)} onClose={() => { setPaying(null); list.reload(); onChange?.(); }} title="Pay viewing fee with M-Pesa"
        subtitle={paying ? `${paying.property?.title || 'Viewing'} · ${fmtDay(paying.date)}, ${paying.timeSlot}` : ''}>
        {paying && (
          <MpesaPay
            viewing={paying}
            onPaid={() => { toast.success('Payment received. Your request was sent to the agent.'); list.reload(); onChange?.(); }}
            onLater={() => setPaying(null)}
            laterLabel="Close"
          />
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(dialog)}
        {...(dialog ? DIALOG[dialog.action] : {})}
        text={dialog ? `${dialog.viewing.property?.title || 'Viewing'} · ${fmtDay(dialog.viewing.date)}, ${dialog.viewing.timeSlot}` : ''}
        onConfirm={(note) => act(dialog.viewing, dialog.action, note)}
        onClose={() => setDialog(null)}
      />
    </div>
  );
}
