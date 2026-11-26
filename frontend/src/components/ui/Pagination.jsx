/* Numbered pill pagination with ellipses: 1 … 4 5 6 … 12 */
function pagesToShow(page, pages) {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const set = new Set([1, pages, page - 1, page, page + 1]);
  const list = [...set].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  const out = [];
  list.forEach((n, i) => {
    if (i && n - list[i - 1] > 1) out.push('…');
    out.push(n);
  });
  return out;
}

export default function Pagination({ page, pages, onChange }) {
  if (!pages || pages <= 1) return null;
  const btn = 'chip size-[40px] text-[13px] transition-colors disabled:opacity-30';
  return (
    <nav className="flex items-center justify-center gap-2" aria-label="Pagination">
      <button type="button" className={`${btn} !bg-transparent border-site border !text-[inherit]`} disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Previous page">
        <svg width="7" height="12" viewBox="0 0 7 12" aria-hidden><path d="M6 1L1 6l5 5" stroke="currentColor" fill="none" strokeWidth="1.3" /></svg>
      </button>
      {pagesToShow(page, pages).map((n, i) => (n === '…' ? (
        <span key={`e${i}`} className="w-[20px] text-center text-muted">…</span>
      ) : (
        <button
          key={n}
          type="button"
          onClick={() => onChange(n)}
          aria-current={n === page ? 'page' : undefined}
          className={`${btn} ${n === page ? '' : '!bg-transparent border-site border !text-[inherit] hover:border-current'}`}
          style={n === page ? { background: 'var(--site-fg)', color: 'var(--site-bg)' } : undefined}
        >
          {n}
        </button>
      )))}
      <button type="button" className={`${btn} !bg-transparent border-site border !text-[inherit]`} disabled={page >= pages} onClick={() => onChange(page + 1)} aria-label="Next page">
        <svg width="7" height="12" viewBox="0 0 7 12" aria-hidden><path d="M1 1l5 5-5 5" stroke="currentColor" fill="none" strokeWidth="1.3" /></svg>
      </button>
    </nav>
  );
}
