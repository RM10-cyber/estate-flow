import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

/* Panel modal in the menu-panel style (white, radius 20px, padding 30px).
   Bottom sheet on phones, centred dialog from md. Esc / backdrop closes, focus is trapped. */
export default function Modal({ open, onClose, title, subtitle, children, labelledBy = 'modal-title' }) {
  const panelRef = useRef(null);
  const lastFocus = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    lastFocus.current = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const t = setTimeout(() => {
      const first = panelRef.current?.querySelector('input, select, textarea, button:not([data-close])');
      (first || panelRef.current)?.focus();
    }, 30);
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab' && panelRef.current) {
        const items = [...panelRef.current.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])')];
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(t);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
      lastFocus.current?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-end justify-center md:items-center md:p-6">
      <div className="anim-fade absolute inset-0 bg-black/60" onClick={onClose} aria-hidden />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
        className="site-light anim-rise relative max-h-[92svh] w-full overflow-y-auto rounded-t-panel !bg-white p-[24px] text-ink outline-none md:max-w-[620px] md:rounded-panel md:p-[30px]"
      >
        <div className="flex items-start justify-between gap-6">
          <div>
            <h2 id={labelledBy} className="font-display text-[28px] font-[560] leading-[1.05] tracking-[0.01em] md:text-[34px]">{title}</h2>
            {subtitle && <p className="mt-2 font-serif text-[15px] font-bold italic leading-[1.3]">{subtitle}</p>}
          </div>
          <button type="button" data-close onClick={onClose} className="chip size-[32px] bg-ink text-white" aria-label="Close">
            <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden><path d="M1 1l8 8M9 1L1 9" stroke="currentColor" strokeWidth="1.3" /></svg>
          </button>
        </div>
        <div className="mt-6">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
