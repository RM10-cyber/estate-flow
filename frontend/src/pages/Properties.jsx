import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import SitePage from '../components/layout/SitePage';
import RollText from '../components/layout/RollText';
import PropertyCard, { PropertyCardSkeleton } from '../components/property/PropertyCard';
import Pagination from '../components/ui/Pagination';
import { parseError, propertyApi } from '../services/api';
import { STATUS_LABEL, TYPE_LABEL, formatPriceShort } from '../utils/format';

/* Properties: light theme like the template portfolio. All filters live in the URL
   (?q=&city=&type=&status=&minPrice=&maxPrice=&bedrooms=&sort=&page=) so results are shareable
   and the back button works. Selects apply at once; text and price inputs after a short pause. */
const PAGE_SIZE = 12;
const FILTER_KEYS = ['q', 'city', 'type', 'status', 'minPrice', 'maxPrice', 'bedrooms'];
const SORTS = [
  { v: 'newest', l: 'Newest first' },
  { v: 'price_asc', l: 'Price: low to high' },
  { v: 'price_desc', l: 'Price: high to low' },
  { v: 'oldest', l: 'Oldest first' },
];

function readFilters(sp) {
  return Object.fromEntries(FILTER_KEYS.map((k) => [k, sp.get(k) || '']));
}

// Client validation for the price range (server validates too).
function priceErrors(f) {
  const e = {};
  const min = f.minPrice === '' ? null : Number(f.minPrice);
  const max = f.maxPrice === '' ? null : Number(f.maxPrice);
  if (min !== null && (!Number.isFinite(min) || min < 0)) e.minPrice = 'Enter a positive number';
  if (max !== null && (!Number.isFinite(max) || max < 0)) e.maxPrice = 'Enter a positive number';
  if (!e.minPrice && !e.maxPrice && min !== null && max !== null && min > max) e.maxPrice = 'Max must be above min';
  return e;
}

function FilterFields({ draft, setField, meta, errors, idPrefix }) {
  const sel = (key, label, options) => (
    <div>
      <label htmlFor={`${idPrefix}-${key}`} className="label mb-[10px] block text-muted">{label}</label>
      <select id={`${idPrefix}-${key}`} className="field" value={draft[key]} onChange={(e) => setField(key, e.target.value, true)}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </div>
  );
  const num = (key, label, placeholder) => (
    <div>
      <label htmlFor={`${idPrefix}-${key}`} className="label mb-[10px] block text-muted">{label}</label>
      <input
        id={`${idPrefix}-${key}`}
        className="field"
        inputMode="numeric"
        placeholder={placeholder}
        value={draft[key]}
        aria-invalid={errors[key] ? 'true' : undefined}
        onChange={(e) => setField(key, e.target.value.replace(/[^\d]/g, ''))}
      />
      {errors[key] && <p role="alert" className="mt-[7px] px-[22px] text-[13px] text-danger">{errors[key]}</p>}
    </div>
  );
  return (
    <>
      {sel('city', 'City', [['', 'All cities'], ...meta.cities.map((c) => [c, c])])}
      {sel('type', 'Type', [['', 'All types'], ...Object.entries(TYPE_LABEL)])}
      {sel('status', 'Status', [['', 'Any status'], ...Object.entries(STATUS_LABEL)])}
      {sel('bedrooms', 'Bedrooms', [['', 'Any'], ['1', '1+'], ['2', '2+'], ['3', '3+'], ['4', '4+'], ['5', '5+']])}
      {num('minPrice', 'Min price (KES)', 'No min')}
      {num('maxPrice', 'Max price (KES)', 'No max')}
    </>
  );
}

export default function Properties() {
  const [sp, setSp] = useSearchParams();
  const applied = useMemo(() => readFilters(sp), [sp]);
  const sort = sp.get('sort') || 'newest';
  const page = Math.max(1, Number(sp.get('page')) || 1);

  const [draft, setDraft] = useState(applied);
  const [meta, setMeta] = useState({ cities: [] });
  const [result, setResult] = useState({ items: [], total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [drawer, setDrawer] = useState(false);
  const debounce = useRef();
  const topRef = useRef(null);

  const errors = priceErrors(draft);

  useEffect(() => { setDraft(applied); }, [applied]);
  useEffect(() => { propertyApi.filters().then((r) => setMeta(r.data.data)).catch(() => {}); }, []);

  // Fetch whenever the URL changes.
  const badRange = Object.keys(priceErrors(applied)).length > 0;
  useEffect(() => {
    let alive = true;
    if (badRange) { setLoading(false); setResult({ items: [], total: 0, pages: 1 }); return undefined; }
    setLoading(true);
    setError('');
    const params = { ...Object.fromEntries(Object.entries(applied).filter(([, v]) => v !== '')), sort, page, limit: PAGE_SIZE };
    propertyApi.list(params)
      .then((r) => alive && setResult({ items: r.data.data, total: r.data.pagination.total, pages: r.data.pagination.pages }))
      .catch((err) => alive && setError(parseError(err).message))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [applied, sort, page, badRange]);

  const pushParams = (next, { keepPage = false } = {}) => {
    const params = new URLSearchParams();
    Object.entries({ ...readFilters(sp), sort: sp.get('sort') || '', page: keepPage ? String(page) : '', ...next })
      .forEach(([k, v]) => { if (v !== '' && v !== undefined && v !== null && !(k === 'sort' && v === 'newest') && !(k === 'page' && String(v) === '1')) params.set(k, v); });
    setSp(params);
  };

  const apply = (values) => {
    if (Object.keys(priceErrors(values)).length) return;
    pushParams({ ...values, page: '' });
  };

  const setField = (key, value, immediate = false) => {
    const next = { ...draft, [key]: value };
    setDraft(next);
    clearTimeout(debounce.current);
    if (drawer) return; // the mobile drawer applies on "Show results"
    if (immediate) apply(next);
    else debounce.current = setTimeout(() => apply(next), 550);
  };

  const clearAll = () => { setDraft(readFilters(new URLSearchParams())); setSp(sort !== 'newest' ? { sort } : {}); setDrawer(false); };
  const goPage = (n) => { pushParams({ page: String(n) }, {}); topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };

  const active = FILTER_KEYS.filter((k) => applied[k]);
  const chipLabel = (k) => {
    const v = applied[k];
    if (k === 'q') return `“${v}”`;
    if (k === 'type') return TYPE_LABEL[v] || v;
    if (k === 'status') return STATUS_LABEL[v] || v;
    if (k === 'bedrooms') return `${v}+ bed`;
    if (k === 'minPrice') return `From ${formatPriceShort(v)}`;
    if (k === 'maxPrice') return `Up to ${formatPriceShort(v)}`;
    return v;
  };

  return (
    <SitePage theme="light" title="Properties" back>
      {/* title row (template Contact/Portfolio: 70px / 32px) */}
      <section className="px-5 pt-[7px] lg:pt-0">
        <h1 className="font-display text-title-sm font-[560] lg:text-title">
          Properties
        </h1>
        <p className="mt-4 max-w-[520px] font-serif text-[16px] italic leading-[1.35] lg:text-[18px]">
          Browse every listing without an account. Log in only when you want to book a viewing or make an offer.
        </p>
      </section>

      {/* search + filters */}
      <section ref={topRef} className="scroll-mt-4 px-5 pt-[40px] lg:pt-[56px]">
        <form
          role="search"
          onSubmit={(e) => { e.preventDefault(); clearTimeout(debounce.current); apply(draft); }}
          className="flex gap-3"
        >
          <label htmlFor="q" className="sr-only">Search properties</label>
          <input id="q" className="field flex-1 bg-white" placeholder="Search by area, city, keyword or amenity" value={draft.q} onChange={(e) => setField('q', e.target.value)} />
          <button type="button" onClick={() => setDrawer(true)} className="btn btn-outline h-[52px] lg:hidden" aria-expanded={drawer}>
            Filters{active.filter((k) => k !== 'q').length ? ` (${active.filter((k) => k !== 'q').length})` : ''}
          </button>
          <button type="submit" className="btn btn-solid hidden h-[52px] lg:inline-flex"><RollText text="Search" /></button>
        </form>

        <div className="mt-6 hidden grid-cols-6 gap-4 lg:grid">
          <FilterFields draft={draft} setField={setField} meta={meta} errors={errors} idPrefix="f" />
        </div>
      </section>

      {/* mobile filter drawer */}
      {drawer && (
        <div className="fixed inset-0 z-[80] lg:hidden" role="dialog" aria-modal="true" aria-label="Filters">
          <div className="anim-fade absolute inset-0 bg-black/50" onClick={() => setDrawer(false)} aria-hidden />
          <div className="site-light anim-rise absolute inset-x-0 bottom-0 max-h-[88svh] overflow-y-auto rounded-t-panel p-[24px]">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[28px] font-[560]">Filters</h2>
              <button type="button" onClick={() => setDrawer(false)} className="chip size-[32px] bg-ink text-white" aria-label="Close filters">
                <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden><path d="M1 1l8 8M9 1L1 9" stroke="currentColor" strokeWidth="1.3" /></svg>
              </button>
            </div>
            <div className="mt-6 grid grid-cols-2 gap-4">
              <FilterFields draft={draft} setField={setField} meta={meta} errors={errors} idPrefix="m" />
            </div>
            <div className="mt-8 flex gap-3">
              <button type="button" onClick={clearAll} className="btn btn-outline flex-1">Clear all</button>
              <button type="button" disabled={Object.keys(errors).length > 0} onClick={() => { apply(draft); setDrawer(false); }} className="btn btn-solid flex-1">Show results</button>
            </div>
          </div>
        </div>
      )}

      {/* results bar */}
      <section className="px-5 pt-[36px]">
        <div className="flex flex-wrap items-center justify-between gap-4 border-site border-b pb-5">
          <p className="text-[14px]" aria-live="polite">
            {loading ? 'Searching…' : `${result.total} ${result.total === 1 ? 'property' : 'properties'}`}
          </p>
          <div className="flex items-center gap-3">
            <label htmlFor="sort" className="label text-muted">Sort</label>
            <select id="sort" className="field h-[42px] w-[210px] text-[14px]" value={sort} onChange={(e) => pushParams({ sort: e.target.value, page: '' })}>
              {SORTS.map((s) => <option key={s.v} value={s.v}>{s.l}</option>)}
            </select>
          </div>
        </div>
        {active.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {active.map((k) => (
              <button key={k} type="button" onClick={() => pushParams({ [k]: '', page: '' })}
                className="flex items-center gap-2 rounded-pill bg-white px-[14px] py-[8px] text-[12px] transition-opacity hover:opacity-70" aria-label={`Remove filter ${chipLabel(k)}`}>
                {chipLabel(k)}
                <svg width="7" height="7" viewBox="0 0 8 8" aria-hidden><path d="M1 1l6 6M7 1L1 7" stroke="currentColor" strokeWidth="1.3" /></svg>
              </button>
            ))}
            <button type="button" onClick={clearAll} className="px-2 text-[12px] underline underline-offset-2">Clear all</button>
          </div>
        )}
      </section>

      {/* grid */}
      <section className="px-5 pb-[100px] pt-[40px] lg:pb-[140px]">
        {badRange ? (
          <div className="bg-white px-6 py-14 text-center">
            <p className="text-[16px]">The minimum price is above the maximum price.</p>
            <button type="button" onClick={() => pushParams({ minPrice: '', maxPrice: '', page: '' })} className="btn btn-solid mt-6"><RollText text="Clear price filter" /></button>
          </div>
        ) : error ? (
          <div className="bg-white px-6 py-14 text-center">
            <p className="text-[16px]">{error}</p>
            <button type="button" onClick={() => setSp(new URLSearchParams(sp))} className="btn btn-solid mt-6"><RollText text="Try again" /></button>
          </div>
        ) : !loading && result.items.length === 0 ? (
          <div className="bg-white px-6 py-16 text-center">
            <p className="font-display text-[28px] font-[560] leading-tight lg:text-[35px]">No properties match</p>
            <p className="mx-auto mt-3 max-w-[380px] font-serif text-[16px] italic">Try widening the price range, choosing another city or clearing some filters.</p>
            <button type="button" onClick={clearAll} className="btn btn-solid mt-8"><RollText text="Clear filters" /></button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-x-[30px] gap-y-[50px] md:grid-cols-2 xl:grid-cols-3">
            {loading
              ? Array.from({ length: 6 }, (_, i) => <PropertyCardSkeleton key={i} />)
              : result.items.map((p, i) => (
                <PropertyCard key={p._id} property={p} index={(page - 1) * PAGE_SIZE + i} sizes="(min-width:1280px) 31vw, (min-width:768px) 47vw, 92vw" />
              ))}
          </div>
        )}
        <div className="mt-16">
          <Pagination page={page} pages={result.pages} onChange={goPage} />
        </div>
      </section>
    </SitePage>
  );
}
