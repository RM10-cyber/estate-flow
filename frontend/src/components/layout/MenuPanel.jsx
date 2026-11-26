import { useEffect } from 'react';
import { Link } from 'react-router-dom';

/* White drop-down menu (template components/site/MenuPanel.tsx):
   top 70px, right 10px, width 576px (min with viewport), radius 20px, padding 30px,
   links 32px/500, opens with grid-template-rows 0fr -> 1fr in 0.35s ease. Phones: at least
   100svh-160px tall with the info block pinned to the bottom. */
export const SITE_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/properties', label: 'Properties' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
];

export const OFFICES = [
  { city: 'Nairobi', lines: ['Westlands Square, 4th Floor', 'Tel. +254 700 100 001'], photo: '/images/office-01.jpg' },
  { city: 'Mombasa', lines: ['Nyali Centre, Links Road', 'Tel. +254 700 100 002'], photo: '/images/office-02.jpg' },
];

export default function MenuPanel({ open, onClose, extraLinks = [] }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <div
      id="site-menu"
      className={`fixed z-50 grid overflow-hidden bg-white text-ink ${open ? '' : 'pointer-events-none'}`}
      style={{
        top: 70,
        right: 10,
        width: 'min(576px, calc(100vw - 20px))',
        borderRadius: 20,
        gridTemplateRows: open ? '1fr' : '0fr',
        visibility: open ? 'visible' : 'hidden',
        transition: `grid-template-rows 0.35s ease, visibility 0s linear ${open ? 0 : 0.35}s`,
        boxShadow: open ? '0 20px 60px rgba(0,0,0,0.18)' : 'none',
      }}
      aria-hidden={!open}
    >
      <div className="min-h-0">
        <div className="flex min-h-[calc(100svh-160px)] flex-col p-[30px] lg:min-h-0">
          <nav className="w-fit text-[32px] font-medium leading-[1.2] lg:w-auto lg:leading-[1.1]" aria-label="Main">
            {SITE_LINKS.map((l) => (
              <Link key={l.to} to={l.to} onClick={onClose} className="block py-[2px] transition-opacity hover:opacity-50" tabIndex={open ? 0 : -1}>
                {l.label}
              </Link>
            ))}
          </nav>
          {extraLinks.length > 0 && (
            <div className="mt-6 flex flex-wrap gap-2">
              {extraLinks.map((l) => (
                <Link key={l.to} to={l.to} onClick={onClose} tabIndex={open ? 0 : -1}
                  className="rounded-pill border border-mute-light px-4 py-2 text-[12px] uppercase transition-colors hover:border-ink">
                  {l.label}
                </Link>
              ))}
            </div>
          )}
          <div className="mt-auto grid grid-cols-2 gap-[30px] pt-[60px] text-[14px] font-medium leading-[1.2] lg:mt-0">
            {OFFICES.map((o) => (
              <div key={o.city}>
                <div>{o.city}</div>
                <div className="mt-4 text-[10px] lg:text-[14px]">
                  {o.lines.map((t) => <div key={t}>{t}</div>)}
                </div>
                <img src={o.photo} alt={`${o.city} office`} loading="lazy" className="mt-4 w-full rounded-photo object-cover" style={{ aspectRatio: '243 / 166' }} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
