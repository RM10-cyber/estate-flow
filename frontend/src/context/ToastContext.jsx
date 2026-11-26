import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';

const ToastContext = createContext(null);
const DURATION_MS = 4200;

/* Small pill toasts, bottom centre, in the template's black/white style.
   Status colours reuse the template form boxes (green ok, red error). */
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const idRef = useRef(0);

  const dismiss = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const push = useCallback((type, message) => {
    const id = ++idRef.current;
    setToasts((t) => [...t.slice(-3), { id, type, message }]);
    setTimeout(() => dismiss(id), DURATION_MS);
    return id;
  }, [dismiss]);

  const api = useMemo(() => ({
    success: (m) => push('success', m),
    error: (m) => push('error', m),
    info: (m) => push('info', m),
  }), [push]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toast-stack pointer-events-none fixed inset-x-0 bottom-4 z-[100] flex flex-col items-center gap-2 px-4" aria-live="polite" role="status">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="anim-rise pointer-events-auto flex max-w-[min(520px,100%)] items-center gap-3 rounded-pill bg-white py-[10px] pl-[14px] pr-[10px] text-[14px] font-medium text-ink shadow-[0_10px_30px_rgba(0,0,0,0.25)] ring-1 ring-black/5"
          >
            <span
              aria-hidden
              className="size-[8px] shrink-0 rounded-full"
              style={{ background: t.type === 'error' ? 'rgb(220,50,50)' : t.type === 'success' ? 'rgb(70,180,80)' : '#111' }}
            />
            <span className="min-w-0 flex-1 leading-[1.3]">{t.message}</span>
            <button type="button" onClick={() => dismiss(t.id)} className="chip size-[26px] bg-ink text-white" aria-label="Dismiss notification">
              <svg width="8" height="8" viewBox="0 0 8 8" aria-hidden><path d="M1 1l6 6M7 1L1 7" stroke="currentColor" strokeWidth="1.2" /></svg>
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}
