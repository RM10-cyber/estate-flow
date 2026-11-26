import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import DashboardShell from '../../components/dashboard/DashboardShell';
import ViewingsList from '../../components/dashboard/ViewingsList';
import InquiriesList from '../../components/dashboard/InquiriesList';
import ProfileForms from '../../components/dashboard/ProfileForms';
import PropertyCard from '../../components/property/PropertyCard';
import { Empty, ErrorBlock, LoadingBlock, useLoader } from '../../components/dashboard/ui';
import { useAuth } from '../../context/AuthContext';
import { userApi, viewingApi, inquiryApi } from '../../services/api';

const TABS = ['viewings', 'interests', 'favorites', 'profile'];

function Favorites() {
  const { isFavorite } = useAuth();
  const favs = useLoader(() => userApi.favorites(), []);
  // Hearts toggled on the cards update the context; hide removed ones without a reload.
  const shown = (favs.data || []).filter((p) => isFavorite(p._id));
  if (favs.loading) return <LoadingBlock />;
  if (favs.error) return <ErrorBlock message={favs.error} onRetry={favs.reload} />;
  if (!shown.length) return <Empty title="No favourites yet" text="Tap the heart on any property to keep it here." to="/properties" cta="Browse properties" />;
  return (
    <div className="grid grid-cols-1 gap-x-[30px] gap-y-[50px] md:grid-cols-2 xl:grid-cols-3">
      {shown.map((p, i) => <PropertyCard key={p._id} property={p} index={i} sizes="(min-width:1280px) 31vw, (min-width:768px) 47vw, 92vw" />)}
    </div>
  );
}

export default function UserDashboard() {
  const [sp, setSp] = useSearchParams();
  const { user, favoriteIds } = useAuth();
  const tab = TABS.includes(sp.get('tab')) ? sp.get('tab') : 'viewings';
  const [counts, setCounts] = useState({});

  const loadCounts = () => Promise.all([
    viewingApi.list({ limit: 1, upcoming: true }),
    inquiryApi.list({ limit: 1, type: 'purchase' }),
  ]).then(([v, q]) => setCounts({ viewings: v.data.pagination?.total, interests: q.data.pagination?.total })).catch(() => {});
  useEffect(() => { loadCounts(); }, []);

  const tabs = [
    { id: 'viewings', label: 'My viewings', count: counts.viewings },
    { id: 'interests', label: 'Purchase interests', count: counts.interests },
    { id: 'favorites', label: 'Favourites', count: favoriteIds.size },
    { id: 'profile', label: 'Profile' },
  ];

  return (
    <DashboardShell
      title="Hello," accent={user.name.split(' ')[0]}
      intro={tab === 'viewings' ? 'Your viewing requests and their status. You can cancel any upcoming viewing.' : undefined}
      tabs={tabs} tab={tab}
      onTab={(t) => setSp(t === 'viewings' ? {} : { tab: t }, { replace: true })}
    >
      {tab === 'viewings' && <ViewingsList mode="user" onChange={loadCounts} />}
      {tab === 'interests' && <InquiriesList mode="user" onChange={loadCounts} />}
      {tab === 'favorites' && <Favorites />}
      {tab === 'profile' && <ProfileForms />}
    </DashboardShell>
  );
}
