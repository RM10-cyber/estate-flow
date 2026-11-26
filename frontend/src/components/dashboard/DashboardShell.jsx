import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import SitePage from '../layout/SitePage';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

/* Light dashboard page: big title row + pill tabs (kept in ?tab= so links and refresh keep the tab). */
export default function DashboardShell({ title, accent, intro, tabs, tab, onTab, actions, children }) {
  const { user } = useAuth();
  const toast = useToast();
  const location = useLocation();

  useEffect(() => {
    if (location.state?.denied) toast.info('That page is not available for your account.');
  }, [location.state, toast]);

  return (
    <SitePage theme="light" title={`${title} ${accent || ''}`.trim()} back={{ to: '/properties', label: 'Browse properties' }}>
      <section className="px-5 pt-[7px] lg:pt-0">
        <p className="label text-muted">{user?.role} · {user?.name}</p>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-6">
          <h1 className="font-display text-title-sm font-[560] lg:text-[64px] lg:leading-none">
            {title} {accent && <span className="serif-accent" style={{ fontSize: '1.075em' }}>{accent}</span>}
          </h1>
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>
        {intro && <p className="mt-4 max-w-[640px] font-serif text-[17px] italic leading-[1.45]">{intro}</p>}
        <nav aria-label="Dashboard sections" className="-mx-5 mt-8 overflow-x-auto px-5 pb-1">
          <div role="tablist" className="flex w-max gap-2">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => onTab(t.id)}
                className={`flex h-[40px] items-center gap-2 rounded-pill px-[18px] text-[12px] uppercase transition-colors ${tab === t.id ? 'bg-ink text-white' : 'bg-white text-ink hover:bg-[#e5e4e0]'}`}
              >
                {t.label}
                {t.count != null && (
                  <span className={`rounded-pill px-[7px] py-[2px] text-[10px] ${tab === t.id ? 'bg-white/20' : 'bg-paper'}`}>{t.count}</span>
                )}
              </button>
            ))}
          </div>
        </nav>
      </section>
      <section className="px-5 pb-[120px] pt-[30px] lg:pb-[140px]" role="tabpanel">{children}</section>
    </SitePage>
  );
}
