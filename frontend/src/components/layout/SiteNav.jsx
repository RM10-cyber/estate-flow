import { DASHBOARD_PATH } from '../auth/ProtectedRoute';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import MenuPanel from './MenuPanel';
import RollText from './RollText';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { loginUrl } from '../../utils/authRedirect';

/* Top bar (template components/site/SiteNav.tsx): 60px tall, not fixed (scrolls away).
   Left: round chip + label (template "EN / Lang" -> account), centre: wordmark 200px,
   right: "Menu" + dots chip. Below lg the labels hide and chips are 30px, 11px from the edges. */
const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map((s) => s[0].toUpperCase()).join('') || 'U';

function AccountMenu({ open, onClose }) {
  const { user, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  if (!user) return null;
  return (
    <div
      className={`fixed left-[10px] top-[70px] z-50 w-[min(300px,calc(100vw-20px))] rounded-panel bg-white p-[24px] text-ink shadow-[0_20px_60px_rgba(0,0,0,0.18)] transition-[opacity,transform] duration-200 ${open ? 'opacity-100' : 'pointer-events-none -translate-y-1 opacity-0'}`}
      aria-hidden={!open}
    >
      <div className="text-[20px] leading-[1.1]">{user.name}</div>
      <div className="mt-1 truncate text-[13px] text-[#8a8986]">{user.email}</div>
      <span className="mt-3 inline-block rounded-pill border border-mute-light px-3 py-1 text-[10px] uppercase">{user.role}</span>
      <div className="mt-5 flex flex-col gap-2 text-[16px]">
        <Link to={DASHBOARD_PATH[user.role] || '/dashboard'} onClick={onClose} tabIndex={open ? 0 : -1} className="hover:opacity-50">{user.role === 'user' ? 'My dashboard' : user.role === 'agent' ? 'Agent dashboard' : 'Admin dashboard'}</Link>
        <Link to="/properties" onClick={onClose} tabIndex={open ? 0 : -1} className="hover:opacity-50">Browse properties</Link>
        <span className="text-[13px] text-[#8a8986]">{user.favorites?.length || 0} saved {user.favorites?.length === 1 ? 'property' : 'properties'}</span>
      </div>
      <button
        type="button"
        tabIndex={open ? 0 : -1}
        onClick={async () => { onClose(); await logout(); toast.success('You are logged out'); navigate('/'); }}
        className="btn mt-6 w-full bg-ink text-white"
      >
        <RollText text="Log out" />
      </button>
    </div>
  );
}

export default function SiteNav() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const { user, loading } = useAuth();
  const location = useLocation();
  const ref = useRef(null);
  const closeAll = useCallback(() => { setMenuOpen(false); setAccountOpen(false); }, []);

  useEffect(() => { closeAll(); }, [location.pathname, closeAll]);
  useEffect(() => {
    if (!menuOpen && !accountOpen) return undefined;
    const out = (e) => ref.current && !ref.current.contains(e.target) && closeAll();
    const esc = (e) => e.key === 'Escape' && closeAll();
    window.addEventListener('pointerdown', out);
    window.addEventListener('keydown', esc);
    return () => { window.removeEventListener('pointerdown', out); window.removeEventListener('keydown', esc); };
  }, [menuOpen, accountOpen, closeAll]);

  const here = location.pathname + location.search;
  const onAuthPage = ['/login', '/register'].includes(location.pathname);
  const guestLinks = user ? [{ to: DASHBOARD_PATH[user.role] || '/dashboard', label: 'Dashboard' }] : [
    { to: loginUrl({ redirect: onAuthPage ? undefined : here }), label: 'Log in' },
    { to: loginUrl({ redirect: onAuthPage ? undefined : here }, '/register'), label: 'Create account' },
  ];

  return (
    <header ref={ref} className="relative z-40 h-nav w-full text-[14px]">
      {/* left: account chip */}
      <div className="nav-chip absolute left-[11px] top-[15px] lg:left-[24px] lg:top-[14px]">
        {loading ? (
          <span className="chip size-[30px] opacity-60 lg:size-[32px]" aria-hidden />
        ) : user ? (
          <button type="button" className="roll-host flex items-center" onClick={() => { setAccountOpen((o) => !o); setMenuOpen(false); }} aria-expanded={accountOpen} aria-label="Account menu">
            <span className="chip size-[30px] lg:size-[32px]">{initials(user.name)}</span>
            <span className="ml-[10px] hidden font-medium leading-[21px] lg:inline-block"><RollText text={user.name.split(' ')[0]} /></span>
          </button>
        ) : (
          <Link to={loginUrl({ redirect: onAuthPage ? undefined : here })} className="roll-host flex items-center" aria-label="Log in">
            <span className="chip size-[30px] lg:size-[32px]">
              <svg width="12" height="13" viewBox="0 0 12 13" aria-hidden><circle cx="6" cy="3.6" r="2.8" fill="none" stroke="currentColor" strokeWidth="1.2" /><path d="M1 12.4c.4-2.9 2.5-4.4 5-4.4s4.6 1.5 5 4.4" fill="none" stroke="currentColor" strokeWidth="1.2" /></svg>
            </span>
            <span className="ml-[10px] hidden font-medium leading-[21px] lg:inline-block"><RollText text="Log in" /></span>
          </Link>
        )}
      </div>

      {/* centre: wordmark */}
      <Link to="/" className="absolute left-1/2 top-[18px] w-[200px] -translate-x-1/2 whitespace-nowrap text-center text-[17px] font-bold leading-[24px] tracking-[0.14em]">
        ESTATEFLOW<sup className="ml-[2px] text-[8px] tracking-normal">®</sup>
      </Link>

      {/* right: menu */}
      <button
        type="button"
        onClick={() => { setMenuOpen((o) => !o); setAccountOpen(false); }}
        aria-expanded={menuOpen}
        aria-controls="site-menu"
        className="nav-chip roll-host absolute right-[11px] top-[15px] flex items-center lg:right-[24px] lg:top-[14px]"
      >
        <span className="mr-[14px] hidden font-medium leading-[14px] lg:inline-block"><RollText text="Menu" /></span>
        <span className="chip size-[30px] lg:size-[32px]">
          <svg width="14" height="4" viewBox="0 0 14 4" aria-hidden>
            <circle cx="2" cy="2" r="1.8" fill="currentColor" /><circle cx="7" cy="2" r="1.8" fill="currentColor" /><circle cx="12" cy="2" r="1.8" fill="currentColor" />
          </svg>
          <span className="sr-only">Menu</span>
        </span>
      </button>

      <MenuPanel open={menuOpen} onClose={closeAll} extraLinks={guestLinks} />
      <AccountMenu open={accountOpen} onClose={closeAll} />
    </header>
  );
}

/* "Back to ..." row under the bar (template BackHome): 10px uppercase underlined, small bracket icon. */
export function BackLink({ to = '/', label = 'Back to Home' }) {
  return (
    <div className="px-5 pb-6 lg:pb-10">
      <Link to={to} className="inline-flex items-center gap-[5px] pt-[19px] text-[10px] font-medium uppercase leading-[26px]">
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden><path d="M1 0v10M1 5h6" stroke="currentColor" strokeWidth="1" fill="none" /></svg>
        <span className="underline underline-offset-2">{label}</span>
      </Link>
    </div>
  );
}
