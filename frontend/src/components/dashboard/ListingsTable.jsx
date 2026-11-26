import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Pagination from '../ui/Pagination';
import { useToast } from '../../context/ToastContext';
import { parseError, propertyApi } from '../../services/api';
import { STATUS_LABEL, TYPE_LABEL, formatKES } from '../../utils/format';
import PropertyForm from './PropertyForm';
import { Badge, ConfirmDialog, Empty, ErrorBlock, LoadingBlock, SmallButton, fmtDate, useLoader } from './ui';

/* Listings CRUD. scope 'mine' (agent: agent=me) or 'all' (admin). */
export default function ListingsTable({ scope, onChange, createSignal }) {
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [editing, setEditing] = useState(null); // property | 'new' | null
  const [removing, setRemoving] = useState(null);

  useEffect(() => { const t = setTimeout(() => { setQuery(q.trim()); setPage(1); }, 400); return () => clearTimeout(t); }, [q]);
  useEffect(() => { if (createSignal) setEditing('new'); }, [createSignal]);

  const list = useLoader(() => propertyApi.list({
    page, limit: 10, sort: 'newest',
    ...(scope === 'mine' && { agent: 'me' }),
    ...(query && { q: query }),
    ...(status && { status }),
  }), [page, query, status, scope]);

  const saved = (p, created) => {
    setEditing(null);
    toast.success(created ? 'Listing published' : 'Listing updated');
    if (created) setPage(1);
    list.reload();
    onChange?.();
  };

  const remove = async () => {
    try {
      await propertyApi.remove(removing._id);
      toast.success('Listing deleted');
      setRemoving(null);
      list.reload();
      onChange?.();
    } catch (err) {
      toast.error(parseError(err).message);
      setRemoving(null);
    }
  };

  return (
    <div>
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <input className="field h-[42px] text-[14px] sm:max-w-[320px]" placeholder="Search title, city, address" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search listings" />
        <select className="field select h-[42px] text-[14px] sm:max-w-[200px]" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Filter by status">
          <option value="">All statuses</option>
          {Object.entries(STATUS_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <button type="button" onClick={() => setEditing('new')} className="btn btn-solid h-[42px] sm:ml-auto">+ New listing</button>
      </div>

      {list.loading && !list.data ? <LoadingBlock /> : list.error ? <ErrorBlock message={list.error} onRetry={list.reload} /> : !list.data?.length ? (
        <Empty title={query || status ? 'No matching listings' : 'No listings yet'} text={query || status ? 'Try another search or status.' : 'Publish your first property to start receiving viewings.'} />
      ) : (
        <div className={`overflow-x-auto bg-white transition-opacity ${list.loading ? 'opacity-60' : ''}`}>
          <table className="w-full min-w-[760px] text-left text-[14px]">
            <thead>
              <tr className="border-b border-mute-light text-[10px] uppercase tracking-[0.04em] text-[#8a8986]">
                <th className="px-5 py-4 font-medium">Property</th>
                <th className="px-3 py-4 font-medium">Price</th>
                <th className="px-3 py-4 font-medium">Status</th>
                {scope === 'all' && <th className="px-3 py-4 font-medium">Agent</th>}
                <th className="px-3 py-4 font-medium">Listed</th>
                <th className="px-5 py-4 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {list.data.map((p) => (
                <tr key={p._id} className="border-b border-[#efeeea] last:border-0" data-testid="listing-row">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <img src={p.images?.[0] || '/images/properties/property-01.jpg'} alt="" className="aspect-[4/3] w-[64px] shrink-0 object-cover" />
                      <div className="min-w-0">
                        <Link to={`/properties/${p._id}`} className="line-clamp-1 hover:underline">{p.title}</Link>
                        <p className="text-[12px] text-[#8a8986]">{TYPE_LABEL[p.type]} · {p.city}{p.featured ? ' · Featured' : ''}</p>
                      </div>
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3">{formatKES(p.price)}</td>
                  <td className="px-3 py-3"><Badge value={p.status} label={STATUS_LABEL[p.status]} /></td>
                  {scope === 'all' && <td className="whitespace-nowrap px-3 py-3 text-[13px]">{p.agent?.name || '—'}</td>}
                  <td className="whitespace-nowrap px-3 py-3 text-[13px] text-[#6b6a67]">{fmtDate(p.createdAt)}</td>
                  <td className="px-5 py-3">
                    <div className="flex justify-end gap-2">
                      <SmallButton onClick={() => setEditing(p)}>Edit</SmallButton>
                      <SmallButton tone="danger" onClick={() => setRemoving(p)}>Delete</SmallButton>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {list.meta && <p className="mt-3 text-[12px] text-[#8a8986]">{list.meta.total} listing{list.meta.total === 1 ? '' : 's'}</p>}
      {list.meta?.pages > 1 && <div className="mt-6"><Pagination page={page} pages={list.meta.pages} onChange={setPage} /></div>}

      <PropertyForm open={Boolean(editing)} property={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={saved} />
      <ConfirmDialog
        open={Boolean(removing)}
        title="Delete this listing?"
        text={`${removing?.title || ''}. Its viewings and purchase interests are deleted too. This cannot be undone.`}
        confirmLabel="Delete listing"
        danger
        onConfirm={remove}
        onClose={() => setRemoving(null)}
      />
    </div>
  );
}
