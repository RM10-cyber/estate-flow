import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import DashboardShell from '../../components/dashboard/DashboardShell';
import ListingsTable from '../../components/dashboard/ListingsTable';
import UsersTable from '../../components/dashboard/UsersTable';
import ViewingsList from '../../components/dashboard/ViewingsList';
import InquiriesList from '../../components/dashboard/InquiriesList';
import { ChartCard, ColumnChart, RankChart } from '../../components/dashboard/Charts';
import { ErrorBlock, LoadingBlock, Panel, StatCard, fmtDay, useLoader } from '../../components/dashboard/ui';
import Spinner from '../../components/ui/Spinner';
import { useToast } from '../../context/ToastContext';
import { adminApi, downloadReport } from '../../services/api';
import { TYPE_LABEL, formatKES, formatPriceShort } from '../../utils/format';

const TABS = ['overview', 'users', 'listings', 'viewings', 'inquiries', 'reports'];
const MONTH = (ym) => new Date(`${ym}-15T12:00:00Z`).toLocaleDateString('en-GB', { month: 'short', year: '2-digit' });
const VIEWING_STATUSES = ['requested', 'confirmed', 'completed', 'declined', 'cancelled'];

function Overview({ stats }) {
  const s = stats.data;
  if (stats.loading && !s) return <LoadingBlock />;
  if (stats.error) return <ErrorBlock message={stats.error} onRetry={stats.reload} />;
  const t = s.totals;
  const offers = s.purchaseInterests.offers;
  const months = s.viewingsPerMonth.slice(-6).map((m) => ({ ...m, label: MONTH(m.month) }));
  const byType = s.propertiesByType.map((r) => ({ ...r, label: TYPE_LABEL[r.type] || r.type }));
  const byStatus = VIEWING_STATUSES.map((k) => ({ status: k[0].toUpperCase() + k.slice(1), count: s.viewingsByStatus[k] || 0 }));

  return (
    <div className="flex flex-col gap-[6px]">
      <div className="grid grid-cols-2 gap-[6px] lg:grid-cols-4">
        <StatCard label="Properties" value={t.properties} sub={`${s.propertiesByStatus['for-sale'] || 0} for sale · ${s.propertiesByStatus['for-rent'] || 0} for rent`} />
        <StatCard label="Users" value={t.users} sub={['user', 'agent', 'admin'].map((r) => { const n = s.usersByRole[r] || 0; return `${n} ${r}${n === 1 ? '' : 's'}`; }).join(' · ')} />
        <StatCard label="Viewings" value={t.viewings} sub={`${t.upcomingViewings} upcoming`} />
        <StatCard label="Purchase interests" value={s.purchaseInterests.total} sub={`${s.purchaseInterests.byStatus.new || 0} new · ${offers.count} with an offer`} />
        <StatCard label="Offers value" value={formatPriceShort(offers.totalAmount)} sub={offers.count ? `Highest ${formatKES(offers.highestAmount)}` : 'No offers yet'} />
        <StatCard label="Viewing-fee revenue" value={formatKES(s.viewingFeeRevenue.total)} sub={`${s.viewingFeeRevenue.paidCount} paid by M-Pesa`} />
        <StatCard label="General messages" value={s.inquiriesByType.general || 0} sub="From the contact page" />
        <StatCard label="Sold / rented" value={(s.propertiesByStatus.sold || 0) + (s.propertiesByStatus.rented || 0)} sub="Closed listings" />
      </div>

      <div className="grid gap-[6px] lg:grid-cols-2">
        <ChartCard title="Viewings per month" sub="Requested viewings by date of the visit, last 6 months" rows={months} columns={[{ key: 'label', label: 'Month' }, { key: 'count', label: 'Viewings' }, { key: 'completed', label: 'Completed' }]}>
          <ColumnChart data={months} x="label" y="count" unit="viewings" />
        </ChartCard>
        <ChartCard title="Viewings by status" sub="All viewings" rows={byStatus} columns={[{ key: 'status', label: 'Status' }, { key: 'count', label: 'Viewings' }]}>
          <RankChart data={byStatus} x="status" y="count" unit="viewings" />
        </ChartCard>
        <ChartCard title="Listings by city" rows={s.propertiesByCity} columns={[{ key: 'city', label: 'City' }, { key: 'count', label: 'Listings' }]}>
          <RankChart data={s.propertiesByCity} x="city" y="count" unit="listings" />
        </ChartCard>
        <ChartCard title="Listings by type" rows={byType} columns={[{ key: 'label', label: 'Type' }, { key: 'count', label: 'Listings' }]}>
          <ColumnChart data={byType} x="label" y="count" unit="listings" height={220} />
        </ChartCard>
      </div>

      {s.recentViewings?.length > 0 && (
        <Panel title="Latest viewing requests" action={<Link to="?tab=viewings" className="text-[12px] uppercase underline">All viewings</Link>}>
          <ul className="divide-y divide-[#efeeea]">
            {s.recentViewings.slice(0, 5).map((v) => (
              <li key={v._id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-[14px]">
                <span className="min-w-0">{v.user?.name} → <span className="text-[#6b6a67]">{v.property?.title}</span></span>
                <span className="text-[13px] text-[#6b6a67]">{fmtDay(v.date)} · {v.timeSlot} · <span className="uppercase">{v.status}</span></span>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}

const REPORTS = [
  { id: 'properties', title: 'Properties', text: 'Every listing with type, status, city, price and agent.', statuses: ['for-sale', 'for-rent', 'sold', 'rented'] },
  { id: 'viewings', title: 'Viewings', text: 'Viewing requests with client, agent, date, slot, status and fee.', statuses: VIEWING_STATUSES },
  { id: 'inquiries', title: 'Inquiries', text: 'Purchase interests, offers and contact messages.', statuses: ['new', 'contacted', 'closed'] },
];

async function blobMessage(err) {
  try { return JSON.parse(await err.response.data.text()).message; } catch { return null; }
}

function Reports() {
  const toast = useToast();
  const [filters, setFilters] = useState({ from: '', to: '' });
  const [status, setStatus] = useState({});
  const [busy, setBusy] = useState('');
  const bad = filters.from && filters.to && filters.from > filters.to;

  const get = async (entity, format) => {
    if (bad) return;
    setBusy(`${entity}-${format}`);
    try {
      const params = { ...(filters.from && { from: filters.from }), ...(filters.to && { to: filters.to }), ...(status[entity] && { status: status[entity] }) };
      const name = await downloadReport(entity, format, params);
      toast.success(`Downloaded ${name}`);
    } catch (err) {
      toast.error((await blobMessage(err)) || 'Could not create the report. Please try again.');
    } finally { setBusy(''); }
  };

  return (
    <div className="flex flex-col gap-[6px]">
      <Panel title="Date range (optional)">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <label className="flex-1 sm:max-w-[220px]"><span className="label text-[#8a8986]">From</span>
            <input type="date" className="field mt-2 h-[44px]" value={filters.from} max={filters.to || undefined} onChange={(e) => setFilters((f) => ({ ...f, from: e.target.value }))} aria-invalid={bad || undefined} />
          </label>
          <label className="flex-1 sm:max-w-[220px]"><span className="label text-[#8a8986]">To</span>
            <input type="date" className="field mt-2 h-[44px]" value={filters.to} min={filters.from || undefined} onChange={(e) => setFilters((f) => ({ ...f, to: e.target.value }))} aria-invalid={bad || undefined} />
          </label>
          {(filters.from || filters.to) && <button type="button" className="btn btn-outline h-[44px]" onClick={() => setFilters({ from: '', to: '' })}>Clear</button>}
        </div>
        {bad && <p role="alert" className="mt-3 text-[13px] text-danger">The start date must be before the end date.</p>}
        <p className="mt-3 text-[12px] text-[#8a8986]">Filters on the date each record was created (viewings: the visit date).</p>
      </Panel>
      <div className="grid gap-[6px] md:grid-cols-3">
        {REPORTS.map((r) => (
          <div key={r.id} className="flex flex-col bg-white p-[20px] sm:p-[28px]" data-testid={`report-${r.id}`}>
            <p className="font-display text-[28px] font-[560] leading-none">{r.title}</p>
            <p className="mt-3 text-[14px] text-[#6b6a67]">{r.text}</p>
            <select className="field mt-5 h-[42px] text-[13px]" aria-label={`${r.title} status`} value={status[r.id] || ''} onChange={(e) => setStatus((s) => ({ ...s, [r.id]: e.target.value }))}>
              <option value="">All statuses</option>
              {r.statuses.map((x) => <option key={x} value={x}>{x}</option>)}
            </select>
            <div className="mt-4 grid grid-cols-2 gap-2">
              {['csv', 'pdf'].map((f) => (
                <button key={f} type="button" disabled={Boolean(busy) || bad} onClick={() => get(r.id, f)} className={`btn h-[44px] ${f === 'pdf' ? 'btn-solid' : 'btn-outline'}`}>
                  {busy === `${r.id}-${f}` && <Spinner size={12} />} {f.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Inquiries() {
  const [type, setType] = useState('purchase');
  return (
    <div>
      <div className="mb-3 flex gap-2">
        {[['purchase', 'Purchase interests'], ['general', 'Contact messages']].map(([k, l]) => (
          <button key={k} type="button" aria-pressed={type === k} onClick={() => setType(k)}
            className={`h-[36px] rounded-pill px-[16px] text-[11px] uppercase ${type === k ? 'bg-ink text-white' : 'bg-white hover:bg-[#e5e4e0]'}`}>{l}</button>
        ))}
      </div>
      <InquiriesList key={type} mode="admin" type={type} />
    </div>
  );
}

export default function AdminDashboard() {
  const [sp, setSp] = useSearchParams();
  const tab = TABS.includes(sp.get('tab')) ? sp.get('tab') : 'overview';
  const stats = useLoader(() => adminApi.stats(), []);
  const s = stats.data;

  const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'users', label: 'Users', count: s?.totals.users },
    { id: 'listings', label: 'All listings', count: s?.totals.properties },
    { id: 'viewings', label: 'Viewings', count: s?.viewingsByStatus.requested || undefined },
    { id: 'inquiries', label: 'Inquiries', count: s?.purchaseInterests.byStatus.new || undefined },
    { id: 'reports', label: 'Reports' },
  ];

  return (
    <DashboardShell
      title="Admin" accent="overview"
      tabs={tabs} tab={tab}
      onTab={(t) => setSp(t === 'overview' ? {} : { tab: t }, { replace: true })}
    >
      {tab === 'overview' && <Overview stats={stats} />}
      {tab === 'users' && <UsersTable onChange={stats.reload} />}
      {tab === 'listings' && <ListingsTable scope="all" onChange={stats.reload} />}
      {tab === 'viewings' && <ViewingsList mode="admin" onChange={stats.reload} />}
      {tab === 'inquiries' && <Inquiries />}
      {tab === 'reports' && <Reports />}
    </DashboardShell>
  );
}
