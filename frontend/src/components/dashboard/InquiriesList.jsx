import { useState } from 'react';
import { Link } from 'react-router-dom';
import Pagination from '../ui/Pagination';
import { useToast } from '../../context/ToastContext';
import { inquiryApi, parseError } from '../../services/api';
import { formatKES } from '../../utils/format';
import { Badge, ConfirmDialog, Empty, ErrorBlock, LoadingBlock, SmallButton, fmtDate, useLoader } from './ui';

const STATUSES = ['new', 'contacted', 'closed'];

/* Purchase interests / offers (and, for admin, general contact messages).
   user: read + withdraw; agent/admin: change status (+ admin delete). */
export default function InquiriesList({ mode, type = 'purchase', onChange }) {
  const toast = useToast();
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState(null);
  const [removing, setRemoving] = useState(null);
  const list = useLoader(() => inquiryApi.list({ page, limit: 10, ...(type && { type }), ...(status && { status }) }), [page, status, type]);

  const setInqStatus = async (q, s) => {
    setBusyId(q._id);
    try {
      await inquiryApi.setStatus(q._id, s);
      list.setData((d) => d.map((x) => (x._id === q._id ? { ...x, status: s } : x)));
      toast.success(`Marked as ${s}`);
      onChange?.();
    } catch (err) {
      toast.error(parseError(err).message);
    } finally {
      setBusyId(null);
    }
  };

  const remove = async () => {
    try {
      await inquiryApi.remove(removing._id);
      toast.success(mode === 'user' ? 'Your interest was withdrawn' : 'Inquiry deleted');
      setRemoving(null);
      list.reload();
      onChange?.();
    } catch (err) {
      toast.error(parseError(err).message);
      setRemoving(null);
    }
  };

  const general = type === 'general';

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter by status">
        {['', ...STATUSES].map((s) => (
          <button key={s || 'all'} type="button" aria-pressed={status === s} onClick={() => { setStatus(s); setPage(1); }}
            className={`h-[32px] rounded-pill border px-[14px] text-[11px] uppercase ${status === s ? 'border-ink bg-ink text-white' : 'border-mute-light hover:border-ink'}`}>
            {s || 'All'}
          </button>
        ))}
      </div>

      {list.loading && !list.data ? <LoadingBlock /> : list.error ? <ErrorBlock message={list.error} onRetry={list.reload} /> : !list.data?.length ? (
        mode === 'user'
          ? <Empty title="No purchase interests yet" text={status ? 'Nothing with this status.' : 'Tell an agent you want to buy or make an offer from any property page.'} to={status ? undefined : '/properties'} cta="Browse properties" />
          : <Empty title={general ? 'No messages' : 'No purchase interests'} text={status ? 'Nothing with this status.' : general ? 'Messages from the contact form will appear here.' : 'Offers and buying interest for your listings will appear here.'} />
      ) : (
        <ul className={`flex flex-col gap-[6px] transition-opacity ${list.loading ? 'opacity-60' : ''}`}>
          {list.data.map((q) => {
            const p = q.property;
            return (
              <li key={q._id} className="grid gap-4 bg-white p-[16px] sm:p-[20px] lg:grid-cols-[1fr_auto] lg:items-start" data-testid="inquiry-row">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge value={q.status} />
                    <span className="text-[12px] text-[#8a8986]">{fmtDate(q.createdAt)}</span>
                    {q.subject && <span className="text-[12px] text-[#8a8986]">· {q.subject}</span>}
                  </div>
                  {!general && (
                    <p className="mt-3 text-[17px] leading-tight">
                      {p?._id ? <Link to={`/properties/${p._id}`} className="hover:underline">{p.title}</Link> : <span className="text-[#8a8986]">Property removed</span>}
                    </p>
                  )}
                  <p className="mt-2 text-[14px]">
                    {q.offerAmount
                      ? <>Offer <strong className="font-semibold">{formatKES(q.offerAmount)}</strong>{p?.price ? <span className="text-[#8a8986]"> · asking {formatKES(p.price)} ({Math.round((q.offerAmount / p.price) * 100)}%)</span> : null}</>
                      : !general && <span className="text-[#6b6a67]">Interest without an offer{p?.price ? ` · asking ${formatKES(p.price)}` : ''}</span>}
                  </p>
                  {mode !== 'user' && (
                    <p className="mt-1 text-[13px] text-[#6b6a67]">
                      From {q.name} · <a className="hover:underline" href={`mailto:${q.email}`}>{q.email}</a>
                      {q.phone && <> · <a className="hover:underline" href={`tel:${q.phone.replace(/\s/g, '')}`}>{q.phone}</a></>}
                    </p>
                  )}
                  {mode === 'user' && q.agent && <p className="mt-1 text-[13px] text-[#6b6a67]">Agent: {q.agent.name} · {q.agent.phone || q.agent.email}</p>}
                  <p className="mt-2 max-w-[760px] font-serif text-[14px] italic leading-[1.45] text-[#6b6a67]">“{q.message}”</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                  {mode !== 'user' && (
                    <label className="flex items-center gap-2 text-[11px] uppercase text-[#8a8986]">
                      Status
                      <select aria-label="Change status" value={q.status} disabled={busyId === q._id} onChange={(e) => setInqStatus(q, e.target.value)}
                        className="h-[34px] cursor-pointer rounded-pill border border-mute-light bg-white px-3 text-[12px] normal-case text-ink">
                        {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </label>
                  )}
                  {(mode === 'admin' || (mode === 'user' && q.status === 'new')) && (
                    <SmallButton tone="danger" onClick={() => setRemoving(q)}>{mode === 'user' ? 'Withdraw' : 'Delete'}</SmallButton>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {list.meta?.pages > 1 && <div className="mt-8"><Pagination page={page} pages={list.meta.pages} onChange={setPage} /></div>}

      <ConfirmDialog
        open={Boolean(removing)}
        title={mode === 'user' ? 'Withdraw your interest?' : 'Delete this inquiry?'}
        text={removing?.property?.title || removing?.subject || ''}
        confirmLabel={mode === 'user' ? 'Withdraw' : 'Delete'}
        danger
        onConfirm={remove}
        onClose={() => setRemoving(null)}
      />
    </div>
  );
}
