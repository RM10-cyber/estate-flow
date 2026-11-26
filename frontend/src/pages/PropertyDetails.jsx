import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import SitePage from '../components/layout/SitePage';
import RollText from '../components/layout/RollText';
import Gallery from '../components/property/Gallery';
import FavoriteButton from '../components/property/FavoriteButton';
import PropertyCard from '../components/property/PropertyCard';
import ViewingModal from '../components/property/ViewingModal';
import PurchaseModal from '../components/property/PurchaseModal';
import { PageLoader } from '../components/ui/Spinner';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { parseError, propertyApi } from '../services/api';
import { loginUrl, saveDraft, takeDraft } from '../utils/authRedirect';
import { STATUS_LABEL, TYPE_LABEL, formatKES, isAvailable, isRental, priceSuffix } from '../utils/format';

/* Property details. Guests see everything; the three actions need an account:
   guest clicks -> /login?redirect=/properties/:id&action=viewing|purchase|favorite ->
   back here with ?action=... -> the matching modal opens (with any saved draft) or the
   favourite is saved, then the action param is removed from the URL. */
export default function PropertyDetails() {
  const { id } = useParams();
  const [sp, setSp] = useSearchParams();
  const navigate = useNavigate();
  const { user, loading: authLoading, isFavorite, toggleFavorite, setSession } = useAuth();
  const toast = useToast();

  const [property, setProperty] = useState(null);
  const [similar, setSimilar] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [modal, setModal] = useState(null); // 'viewing' | 'purchase'
  const [draft, setDraft] = useState(null);
  const handledAction = useRef(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    propertyApi.get(id)
      .then(async (r) => {
        if (!alive) return;
        const p = r.data.data;
        setProperty(p);
        const s = await propertyApi.list({ city: p.city, limit: 4 }).catch(() => null);
        if (alive && s) setSimilar(s.data.data.filter((x) => x._id !== p._id).slice(0, 3));
      })
      .catch((err) => alive && setError(parseError(err)))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [id]);

  const sendToLogin = useCallback((action) => {
    navigate(loginUrl({ redirect: `/properties/${id}`, action }));
  }, [navigate, id]);

  const startAction = (action) => {
    if (!user) { sendToLogin(action); return; }
    setDraft(null);
    setModal(action);
  };

  // Session expired while the form was open: keep the choices, log in again, come back.
  const onUnauthorized = (action) => (values) => {
    saveDraft(id, action, values);
    setModal(null);
    setSession(null); // cookie is gone: drop the stale user so /login shows the form
    toast.info('Your session has expired. Please log in again.');
    sendToLogin(action);
  };

  // Resume the action the guest started before logging in.
  useEffect(() => {
    const action = sp.get('action');
    if (!action || !property || authLoading) return;
    const key = `${id}:${action}`;
    if (handledAction.current === key) return;
    handledAction.current = key;

    const clearParam = () => {
      const next = new URLSearchParams(sp);
      next.delete('action');
      setSp(next, { replace: true });
    };

    if (!user) { clearParam(); return; }
    if ((action === 'viewing' || action === 'purchase') && isAvailable(property)) {
      setDraft(takeDraft(id, action));
      setModal(action);
    } else if (action === 'favorite') {
      if (isFavorite(id)) toast.info('This property is already in your favourites');
      else toggleFavorite(id).then(() => toast.success('Saved to your favourites')).catch((err) => toast.error(parseError(err).message));
    }
    clearParam();
  }, [sp, property, authLoading, user, id, setSp, isFavorite, toggleFavorite, toast]);

  if (loading) return <SitePage theme="light" title="Property" back={{ to: '/properties', label: 'Back to properties' }}><PageLoader /></SitePage>;

  if (error || !property) {
    const notFound = error?.status === 404 || error?.status === 400;
    return (
      <SitePage theme="light" title="Property not found" back={{ to: '/properties', label: 'Back to properties' }}>
        <section className="flex min-h-[50vh] flex-col items-center justify-center px-5 pb-24 text-center">
          <h1 className="font-display text-title-sm font-[560] lg:text-title">{notFound ? 'Property not found' : 'Something went wrong'}</h1>
          <p className="mt-5 max-w-[420px] font-serif text-[17px] italic">{notFound ? 'This listing may have been removed.' : error?.message}</p>
          <Link to="/properties" className="btn btn-solid mt-10"><RollText text="Browse properties" /></Link>
        </section>
      </SitePage>
    );
  }

  const p = property;
  const available = isAvailable(p);
  const rental = isRental(p);
  const facts = [
    ['Type', TYPE_LABEL[p.type]],
    ['Status', STATUS_LABEL[p.status]],
    ['Bedrooms', p.type === 'land' || p.type === 'commercial' ? null : String(p.bedrooms)],
    ['Bathrooms', p.type === 'land' ? null : String(p.bathrooms)],
    ['Area', p.area ? `${p.area.toLocaleString('en-KE')} m²` : null],
    ['Listed', new Date(p.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })],
  ].filter(([, v]) => v);

  const actions = (
    <>
      <button type="button" onClick={() => startAction('viewing')} disabled={!available} className="btn btn-solid h-[52px] w-full">
        <RollText text="Book a viewing" />
      </button>
      <button type="button" onClick={() => startAction('purchase')} disabled={!available} className="btn btn-outline h-[52px] w-full">
        <RollText text={rental ? "I'm interested in renting" : "I'm interested in buying"} />
      </button>
    </>
  );

  return (
    <SitePage theme="light" title={p.title} back={{ to: '/properties', label: 'Back to properties' }}>
      {/* title row */}
      <section className="px-5 pt-[7px] lg:pt-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-pill px-3 py-[6px] text-[10px] uppercase leading-none ${available ? 'bg-white' : 'bg-ink text-white'}`}>{STATUS_LABEL[p.status]}</span>
          {p.featured && <span className="rounded-pill border border-mute-light px-3 py-[5px] text-[10px] uppercase leading-none">Featured</span>}
        </div>
        <h1 className="mt-5 max-w-[1100px] font-display text-title-sm font-[560] lg:text-[60px] lg:leading-[1.02]" style={{ textWrap: 'balance' }}>{p.title}</h1>
        <p className="mt-4 font-serif text-[17px] italic lg:text-[20px]">{p.address}, {p.city}</p>
      </section>

      <section className="grid gap-10 px-5 pb-[120px] pt-[36px] lg:grid-cols-[minmax(0,2fr)_minmax(320px,1fr)] lg:gap-[30px] lg:pb-[140px] lg:pt-[48px]">
        {/* left column */}
        <div className="min-w-0">
          <Gallery images={p.images} title={p.title} />

          <dl className="mt-10 grid grid-cols-2 border-site border-t sm:grid-cols-3">
            {facts.map(([k, v]) => (
              <div key={k} className="border-site border-b py-5 pr-4">
                <dt className="label text-muted">{k}</dt>
                <dd className="mt-3 font-display text-[22px] font-[560] leading-none lg:text-[28px]">{v}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-12 grid gap-8 lg:grid-cols-[180px_1fr]">
            <h2 className="label text-muted">About this property</h2>
            <p className="max-w-[720px] whitespace-pre-line text-[17px] leading-[1.6] lg:text-[19px]">{p.description}</p>
          </div>

          {p.amenities?.length > 0 && (
            <div className="mt-12 grid gap-6 lg:grid-cols-[180px_1fr]">
              <h2 className="label text-muted">Amenities</h2>
              <ul className="flex flex-wrap gap-2">
                {p.amenities.map((a) => <li key={a} className="rounded-pill bg-white px-4 py-[9px] text-[13px]">{a}</li>)}
              </ul>
            </div>
          )}
        </div>

        {/* right column: price + actions + agent (sticky on desktop) */}
        <aside className="lg:sticky lg:top-6 lg:self-start">
          <div className="bg-white p-[24px] lg:p-[30px]">
            <p className="label text-[#8a8986]">{rental ? 'Monthly rent' : 'Asking price'}</p>
            <p className="mt-3 font-display text-[34px] font-[560] leading-none tracking-[0.01em] lg:text-[42px]">
              {formatKES(p.price)}<span className="text-[16px] text-[#8a8986]">{priceSuffix(p)}</span>
            </p>
            {available ? (
              <>
                <div className="mt-7 flex flex-col gap-3">{actions}</div>
                <div className="mt-3"><FavoriteButton propertyId={p._id} withLabel className="h-[52px] w-full" /></div>
                {!user && !authLoading && (
                  <p className="mt-5 text-center text-[12px] leading-[1.45] text-[#8a8986]">
                    Free to browse. You will be asked to <Link to={loginUrl({ redirect: `/properties/${p._id}` })} className="underline">log in</Link> when you book or make an offer.
                  </p>
                )}
              </>
            ) : (
              <>
                <p className="mt-6 rounded-[16px] bg-paper px-5 py-4 text-[14px] leading-[1.45]">
                  This property has been {p.status === 'sold' ? 'sold' : 'rented'}. Browse similar homes below or save it to your favourites.
                </p>
                <div className="mt-3"><FavoriteButton propertyId={p._id} withLabel className="h-[52px] w-full" /></div>
              </>
            )}
          </div>

          {p.agent && (
            <div className="mt-[10px] bg-white p-[24px] lg:p-[30px]">
              <p className="label text-[#8a8986]">Listing agent</p>
              <div className="mt-4 flex items-center gap-4">
                <span className="chip size-[48px] bg-ink text-[14px] text-white">{p.agent.name.split(' ').map((s) => s[0]).slice(0, 2).join('')}</span>
                <div className="min-w-0">
                  <p className="text-[18px] leading-tight">{p.agent.name}</p>
                  <p className="mt-1 font-serif text-[14px] italic text-[#8a8986]">EstateFlow agent</p>
                </div>
              </div>
              <div className="mt-5 flex flex-col gap-2 text-[14px]">
                {p.agent.phone && <a href={`tel:${p.agent.phone.replace(/\s/g, '')}`} className="underline-offset-2 hover:underline">{p.agent.phone}</a>}
                <a href={`mailto:${p.agent.email}?subject=${encodeURIComponent(p.title)}`} className="truncate underline-offset-2 hover:underline">{p.agent.email}</a>
              </div>
            </div>
          )}
        </aside>
      </section>

      {similar.length > 0 && (
        <section className="border-site border-t px-5 pb-[120px] pt-[70px] lg:pb-[140px]">
          <div className="flex items-end justify-between gap-6">
            <h2 className="font-display text-[32px] font-[560] leading-none lg:text-[48px]">
              More in <span className="font-serif font-bold italic" style={{ fontSize: '1.075em' }}>{p.city}</span>
            </h2>
            <Link to={`/properties?city=${encodeURIComponent(p.city)}`} className="btn btn-outline hidden sm:inline-flex"><RollText text="See all" /></Link>
          </div>
          <div className="mt-10 grid grid-cols-1 gap-x-[30px] gap-y-[50px] md:grid-cols-2 xl:grid-cols-3">
            {similar.map((s, i) => <PropertyCard key={s._id} property={s} index={i} sizes="(min-width:1280px) 31vw, (min-width:768px) 47vw, 92vw" />)}
          </div>
        </section>
      )}

      {/* phones: action bar pinned to the bottom */}
      {available && (
        <div className="mobile-action-bar fixed inset-x-0 bottom-0 z-30 flex gap-2 border-t border-mute-light bg-paper/95 px-4 py-3 backdrop-blur lg:hidden">
          <button type="button" onClick={() => startAction('viewing')} className="btn btn-solid h-[48px] flex-1">Book a viewing</button>
          <button type="button" onClick={() => startAction('purchase')} className="btn btn-outline h-[48px] flex-1">{rental ? 'Enquire' : 'Make an offer'}</button>
          <FavoriteButton propertyId={p._id} size={48} className="border border-mute-light" />
        </div>
      )}

      <ViewingModal
        open={modal === 'viewing'}
        onClose={() => setModal(null)}
        property={p}
        draft={draft}
        onUnauthorized={onUnauthorized('viewing')}
        onBooked={(r) => { if (!(r.data?.fee?.amount > 0)) toast.success(r.message || 'Viewing requested'); }}
      />
      <PurchaseModal
        open={modal === 'purchase'}
        onClose={() => setModal(null)}
        property={p}
        draft={draft}
        onUnauthorized={onUnauthorized('purchase')}
      />
    </SitePage>
  );
}
