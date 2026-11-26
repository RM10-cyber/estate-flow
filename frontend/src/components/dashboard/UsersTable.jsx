import { useEffect, useState } from 'react';
import Pagination from '../ui/Pagination';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { adminApi, parseError } from '../../services/api';
import { Badge, ConfirmDialog, Empty, ErrorBlock, LoadingBlock, SmallButton, fmtDate, useLoader } from './ui';

const ROLES = ['user', 'agent', 'admin'];

export default function UsersTable({ onChange }) {
  const { user: me } = useAuth();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [role, setRole] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [pendingRole, setPendingRole] = useState(null); // { user, role }
  const [removing, setRemoving] = useState(null);

  useEffect(() => { const t = setTimeout(() => { setQuery(q.trim()); setPage(1); }, 400); return () => clearTimeout(t); }, [q]);
  const list = useLoader(() => adminApi.users({ page, limit: 10, ...(query && { q: query }), ...(role && { role }) }), [page, query, role]);

  const changeRole = async () => {
    const { user, role: r } = pendingRole;
    setBusyId(user._id);
    try {
      await adminApi.setRole(user._id, r);
      list.setData((d) => d.map((u) => (u._id === user._id ? { ...u, role: r } : u)));
      toast.success(`${user.name} is now ${r === 'user' ? 'a' : 'an'} ${r}`); // a user, an agent, an admin
      onChange?.();
    } catch (err) {
      toast.error(parseError(err).message);
    } finally {
      setBusyId(null);
      setPendingRole(null);
    }
  };

  const remove = async () => {
    try {
      await adminApi.removeUser(removing._id);
      toast.success('User deleted');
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
      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <input className="field h-[42px] text-[14px] sm:max-w-[320px]" placeholder="Search name or email" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search users" />
        <select className="field h-[42px] text-[14px] sm:max-w-[180px]" value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }} aria-label="Filter by role">
          <option value="">All roles</option>
          {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
      </div>
      {list.loading && !list.data ? <LoadingBlock /> : list.error ? <ErrorBlock message={list.error} onRetry={list.reload} /> : !list.data?.length ? (
        <Empty title="No users found" text="Try another search or role." />
      ) : (
        <div className={`overflow-x-auto bg-white transition-opacity ${list.loading ? 'opacity-60' : ''}`}>
          <table className="w-full min-w-[720px] text-left text-[14px]">
            <thead>
              <tr className="border-b border-mute-light text-[10px] uppercase tracking-[0.04em] text-[#8a8986]">
                <th className="px-5 py-4 font-medium">Name</th>
                <th className="px-3 py-4 font-medium">Phone</th>
                <th className="px-3 py-4 font-medium">Joined</th>
                <th className="px-3 py-4 font-medium">Role</th>
                <th className="px-5 py-4 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {list.data.map((u) => {
                const self = u._id === me._id;
                return (
                  <tr key={u._id} className="border-b border-[#efeeea] last:border-0" data-testid="user-row">
                    <td className="px-5 py-3">
                      <p>{u.name} {self && <span className="text-[12px] text-[#8a8986]">(you)</span>}</p>
                      <a href={`mailto:${u.email}`} className="text-[12px] text-[#8a8986] hover:underline">{u.email}</a>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-[13px]">{u.phone || '—'}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-[13px] text-[#6b6a67]">{fmtDate(u.createdAt)}</td>
                    <td className="px-3 py-3">
                      {self ? <Badge value={u.role} /> : (
                        <select aria-label={`Role for ${u.name}`} value={u.role} disabled={busyId === u._id}
                          onChange={(e) => setPendingRole({ user: u, role: e.target.value })}
                          className="h-[34px] cursor-pointer rounded-pill border border-mute-light bg-white px-3 text-[12px]">
                          {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                        </select>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right">
                      {!self && <SmallButton tone="danger" onClick={() => setRemoving(u)}>Delete</SmallButton>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {list.meta && <p className="mt-3 text-[12px] text-[#8a8986]">{list.meta.total} user{list.meta.total === 1 ? '' : 's'}</p>}
      {list.meta?.pages > 1 && <div className="mt-6"><Pagination page={page} pages={list.meta.pages} onChange={setPage} /></div>}

      <ConfirmDialog
        open={Boolean(pendingRole)}
        title="Change role?"
        text={pendingRole ? `${pendingRole.user.name}: ${pendingRole.user.role} → ${pendingRole.role}` : ''}
        confirmLabel="Change role"
        onConfirm={changeRole}
        onClose={() => setPendingRole(null)}
      />
      <ConfirmDialog
        open={Boolean(removing)}
        title="Delete this user?"
        text={`${removing?.name || ''} (${removing?.email || ''}). Their viewings and inquiries are removed; their listings move to you.`}
        confirmLabel="Delete user"
        danger
        onConfirm={remove}
        onClose={() => setRemoving(null)}
      />
    </div>
  );
}
