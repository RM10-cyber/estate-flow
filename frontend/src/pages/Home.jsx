import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import SiteNav from '../components/layout/SiteNav';
import Footer from '../components/layout/Footer';
import HomeIntro from '../components/home/HomeIntro';
import WhereCreativity from '../components/home/WhereCreativity';
import StudioStory from '../components/home/StudioStory';
import RollText from '../components/layout/RollText';
import PropertyCard, { PropertyCardSkeleton } from '../components/property/PropertyCard';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { propertyApi } from '../services/api';
import { TYPE_LABEL } from '../utils/format';

/* Home, in the template's home order (real-estate-template app/page.tsx):
   light top block = nav + animated hero (HomeIntro) + quick search + featured listings,
   then the "Where creativity" wheel and StudioStory (both copied from the template),
   then the city index, "how it works", the "Let's find your home" band and the footer.
   Guests can use everything here; the search and every CTA lead to /properties. */

function Cross() {
  return <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden className="block"><path d="M5 0v10M0 5h10" stroke="currentColor" strokeWidth="1" fill="none" /></svg>;
}

function QuickSearch({ total }) {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [type, setType] = useState('');

  const submit = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (type) params.set('type', type);
    navigate(`/properties${params.toString() ? `?${params}` : ''}`);
  };

  return (
    <section className="px-5 pb-[20px] pt-[70px] lg:pt-[110px]">
      <div className="grid gap-10 lg:grid-cols-[1fr_1fr] lg:items-end">
        <div>
          <p className="label text-muted">{total ? `${total} homes across Kenya` : 'Homes across Kenya'}</p>
          <h2 className="mt-5 max-w-[760px] font-display font-[560] leading-[0.98] tracking-[0.01em]" style={{ fontSize: 'clamp(36px, 4.9vw, 70px)', textWrap: 'balance' }}>
            Find the home that{' '}
            <span className="font-serif font-bold italic" style={{ fontSize: '1.075em' }}>fits</span> your life
          </h2>
        </div>
        <form onSubmit={submit} role="search" className="flex w-full flex-col gap-3 sm:flex-row sm:items-center">
          <label htmlFor="hero-q" className="sr-only">Search by area, city or keyword</label>
          <input id="hero-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Area, city or keyword" className="field h-[56px] shrink-0 bg-white sm:flex-1" />
          <label htmlFor="hero-type" className="sr-only">Property type</label>
          <select id="hero-type" value={type} onChange={(e) => setType(e.target.value)} className="field h-[56px] bg-white sm:w-[180px]">
            <option value="">Any type</option>
            {Object.entries(TYPE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <button type="submit" className="btn btn-solid h-[56px] px-[30px]"><RollText text="Search" /></button>
        </form>
      </div>
    </section>
  );
}

function Featured({ items, loading, error, retry }) {
  return (
    <section className="px-5 pb-[90px] pt-[90px] lg:pb-[140px] lg:pt-[120px]">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="label text-muted">Selected listings</p>
          <h2 className="mt-5 font-display font-[560] leading-none tracking-[0.01em]" style={{ fontSize: 'clamp(32px, 4.9vw, 70px)' }}>
            Featured <span className="font-serif font-bold italic" style={{ fontSize: '1.075em' }}>homes</span>
          </h2>
        </div>
        <Link to="/properties" className="btn btn-outline self-start lg:self-auto"><RollText text="Browse all properties" /></Link>
      </div>

      {error ? (
        <div className="mt-14 border-site border px-6 py-10 text-center">
          <p className="text-[16px]">{error}</p>
          <button type="button" onClick={retry} className="btn btn-solid mt-6"><RollText text="Try again" /></button>
        </div>
      ) : (
        <div className="mt-14 grid grid-cols-1 gap-x-[30px] gap-y-[60px] md:grid-cols-2 lg:grid-cols-3">
          {loading
            ? Array.from({ length: 6 }, (_, i) => <PropertyCardSkeleton key={i} />)
            : items.map((p, i) => <PropertyCard key={p._id} property={p} index={i} sizes="(min-width:1024px) 31vw, (min-width:768px) 47vw, 92vw" />)}
        </div>
      )}
      {!loading && !error && items.length === 0 && (
        <p className="mt-14 text-[16px] text-muted">No featured listings yet. <Link to="/properties" className="underline">See all properties</Link>.</p>
      )}
    </section>
  );
}

function Cities({ cities }) {
  if (!cities.length) return null;
  return (
    <section className="border-site border-t px-5 py-[80px] lg:py-[110px]">
      <div className="grid gap-10 lg:grid-cols-[1fr_2fr]">
        <div>
          <p className="label text-muted">Browse by city</p>
          <p className="mt-5 max-w-[360px] font-serif text-[20px] italic leading-[1.3]">From Nairobi apartments to beach plots in Diani.</p>
        </div>
        <ul className="flex flex-col">
          {cities.map((c, i) => (
            <li key={c} className="border-site border-b first:border-t">
              <Link to={`/properties?city=${encodeURIComponent(c)}`} className="roll-host flex items-center justify-between gap-6 py-[18px] lg:py-[22px]">
                <span className="flex items-baseline gap-5">
                  <span className="w-[28px] text-[12px] text-muted">{String(i + 1).padStart(2, '0')}</span>
                  <span className="font-display text-[28px] font-[560] leading-none tracking-[0.01em] lg:text-[44px]">{c}</span>
                </span>
                <span className="text-[14px]"><RollText text="View homes" /></span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const STEPS = [
  { n: '01', t: 'Browse freely', d: 'Search, filter and explore every listing without an account.' },
  { n: '02', t: 'Book a viewing', d: 'Pick a date and a free time slot. The agent confirms by email.' },
  { n: '03', t: 'Make an offer', d: 'Tell the agent you are interested in buying, with or without an offer.' },
];

function HowItWorks() {
  return (
    <section className="border-site border-t px-5 py-[80px] lg:py-[110px]">
      <p className="label text-muted">How it works</p>
      <div className="mt-10 grid gap-10 md:grid-cols-3 md:gap-[30px]">
        {STEPS.map((s) => (
          <div key={s.n} className="relative">
            <div className="mb-6 flex items-center gap-3 text-muted"><Cross /><span className="text-[12px]">{s.n}</span></div>
            <h3 className="font-display text-[28px] font-[560] leading-none tracking-[0.01em] lg:text-[35px]">{s.t}</h3>
            <p className="mt-4 max-w-[380px] text-[15px] leading-[1.45] text-muted">{s.d}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function LetsFind() {
  return (
    <section className="relative bg-white px-5 py-[110px] text-center text-ink lg:py-[130px]">
      <div className="pointer-events-none absolute inset-x-5 top-6 flex justify-between lg:inset-x-[22px]" aria-hidden><Cross /><Cross /></div>
      <div className="mx-auto font-medium leading-none" style={{ fontSize: 'clamp(54px, 8.33vw, 120px)' }}>
        <h2>Let&apos;s find</h2>
        <p className="mt-[0.1667em] leading-[1.025]"><span className="font-serif font-bold italic" style={{ fontSize: '1.075em' }}>your home</span></p>
      </div>
      <div className="mt-12 flex flex-wrap justify-center gap-3">
        <Link to="/properties" className="btn bg-ink text-white"><RollText text="Browse properties" /></Link>
        <Link to="/contact" className="btn border border-mute-light text-ink hover:border-ink"><RollText text="Talk to an agent" /></Link>
      </div>
      <div className="pointer-events-none absolute inset-x-5 bottom-6 flex justify-between lg:inset-x-[22px]" aria-hidden><Cross /><Cross /></div>
    </section>
  );
}

export default function Home() {
  useEffect(() => { document.title = 'EstateFlow | Homes across Kenya'; }, []);
  const [featured, setFeatured] = useState([]);
  const [cities, setCities] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError('');
    Promise.all([
      propertyApi.list({ featured: true, limit: 6, sort: 'newest' }),
      propertyApi.list({ limit: 1 }),
      propertyApi.filters(),
    ])
      .then(async ([f, all, meta]) => {
        if (!alive) return;
        let items = f.data.data;
        if (items.length < 3) items = (await propertyApi.list({ limit: 6, status: 'for-sale,for-rent' })).data.data;
        if (!alive) return;
        setFeatured(items);
        setTotal(all.data.pagination.total);
        setCities(meta.data.data.cities);
      })
      .catch(() => alive && setError('We could not load the listings right now.'))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [attempt]);

  // the featured grid and city list change the page height after mount: re-measure the pinned sections
  useEffect(() => {
    if (loading) return undefined;
    const id = requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => cancelAnimationFrame(id);
  }, [loading, cities.length]);

  // live numbers for the StudioStory stats column (fall back to its defaults while loading)
  const stats = total ? [
    { n: String(total), a: 'Homes', b: 'listed' },
    { n: String(cities.length), a: 'Cities', b: 'covered' },
    { n: '24h', a: 'To confirm', b: 'a viewing' },
    { n: '0', a: 'Fees to', b: 'browse' },
  ] : undefined;

  return (
    <div className="site-dark min-h-screen bg-black font-sans antialiased">{/* not flex: GSAP disables pin spacing inside flex parents */}
      <div data-intro="pending" className="home-top">
        <div className="hi-nav"><SiteNav /></div>
        <HomeIntro />
        <div className="hi-after">
          <QuickSearch total={total} />
          <Featured items={featured} loading={loading} error={error} retry={() => setAttempt((a) => a + 1)} />
        </div>
      </div>
      <WhereCreativity />
      <StudioStory stats={stats} />
      <main className="site-dark">
        <Cities cities={cities} />
        <HowItWorks />
        <LetsFind />
      </main>
      <Footer />
    </div>
  );
}
