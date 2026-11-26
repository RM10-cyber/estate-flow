import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import DashboardShell from '../../components/dashboard/DashboardShell';
import ListingsTable from '../../components/dashboard/ListingsTable';
import ViewingsList from '../../components/dashboard/ViewingsList';
import InquiriesList from '../../components/dashboard/InquiriesList';
import ProfileForms from '../../components/dashboard/ProfileForms';
import { StatCard } from '../../components/dashboard/ui';
import { useAuth } from '../../context/AuthContext';
import { inquiryApi, propertyApi, viewingApi } from '../../services/api';

const TABS = ['listings', 'viewings', 'interests', 'profile'];

export default function AgentDashboard() {
  const [sp, setSp] = useSearchParams();
  const { user } = useAuth();
  const tab = TABS.includes(sp.get('tab')) ? sp.get('tab') : 'listings';
  const [c, setC] = useState({});

  const loadCounts = () => Promise.all([
    propertyApi.list({ agent: 'me', limit: 1 }),
    viewingApi.list({ status: 'requested', limit: 1 }),
    viewingApi.list({ status: 'confirmed', upcoming: true, limit: 1 }),
    inquiryApi.list({ type: 'purchase', status: 'new', limit: 1 }),
  ]).then(([l, r, u, q]) => setC({
    listings: l.data.pagination.total, requested: r.data.pagination.total, upcoming: u.data.pagination.total, interests: q.data.pagination.total,
  })).catch(() => {});
  useEffect(() => { loadCounts(); }, []);

  const tabs = [
    { id: 'listings', label: 'My listings', count: c.listings },
    { id: 'viewings', label: 'Viewings', count: c.requested || undefined },
    { id: 'interests', label: 'Purchase interests', count: c.interests || undefined },
    { id: 'profile', label: 'Profile' },
  ];

  return (
    <DashboardShell
      title="Agent" accent="desk"
      intro={`Welcome back, ${user.name.split(' ')[0]}. Manage your listings and answer viewing requests.`}
      tabs={tabs} tab={tab}
      onTab={(t) => setSp(t === 'listings' ? {} : { tab: t }, { replace: true })}
    >
      {tab !== 'profile' && (
        <div className="mb-[30px] grid grid-cols-2 gap-[6px] lg:grid-cols-4">
          <StatCard label="Listings" value={c.listings ?? '–'} />
          <StatCard label="Awaiting your reply" value={c.requested ?? '–'} sub="Viewing requests" />
          <StatCard label="Upcoming confirmed" value={c.upcoming ?? '–'} sub="Viewings" />
          <StatCard label="New purchase interests" value={c.interests ?? '–'} />
        </div>
      )}
      {tab === 'listings' && <ListingsTable scope="mine" onChange={loadCounts} />}
      {tab === 'viewings' && <ViewingsList mode="agent" onChange={loadCounts} />}
      {tab === 'interests' && <InquiriesList mode="agent" onChange={loadCounts} />}
      {tab === 'profile' && <ProfileForms />}
    </DashboardShell>
  );
}
