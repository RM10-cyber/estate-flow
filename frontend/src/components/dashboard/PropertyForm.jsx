import { useEffect, useState } from 'react';
import Modal from '../ui/Modal';
import Field, { FormMessage } from '../ui/Field';
import Spinner from '../ui/Spinner';
import { useAuth } from '../../context/AuthContext';
import { adminApi, parseError, propertyApi } from '../../services/api';
import { STATUS_LABEL, TYPE_LABEL } from '../../utils/format';

/* Local photo library (no uploads, no hotlinks: frontend/public/images/properties). */
const LIBRARY = Array.from({ length: 16 }, (_, i) => `/images/properties/property-${String(i + 1).padStart(2, '0')}.jpg`);

const EMPTY = {
  title: '', description: '', price: '', type: 'apartment', status: 'for-sale', city: '', address: '',
  bedrooms: '', bathrooms: '', area: '', amenities: '', images: [], featured: false, agent: '',
};

const toForm = (p) => (p ? {
  ...EMPTY,
  ...p,
  price: String(p.price ?? ''),
  bedrooms: String(p.bedrooms ?? ''),
  bathrooms: String(p.bathrooms ?? ''),
  area: p.area ? String(p.area) : '',
  amenities: (p.amenities || []).join(', '),
  images: p.images || [],
  agent: p.agent?._id || p.agent || '',
} : EMPTY);

const intOk = (v) => v === '' || (/^\d+$/.test(v) && Number(v) <= 50);
const numOk = (v) => v === '' || (!Number.isNaN(Number(v)) && Number(v) >= 0);

function check(v) {
  const e = {};
  const t = v.title.trim();
  if (!t) e.title = 'Title is required'; else if (t.length < 3 || t.length > 120) e.title = 'Title must be 3-120 characters';
  const d = v.description.trim();
  if (!d) e.description = 'Description is required'; else if (d.length < 10) e.description = 'Description must be at least 10 characters';
  if (v.price === '') e.price = 'Price is required';
  else if (!/^\d+(\.\d+)?$/.test(String(v.price).replace(/,/g, ''))) e.price = 'Price must be a positive number';
  if (!v.city.trim() || v.city.trim().length < 2) e.city = 'City is required';
  if (!v.address.trim() || v.address.trim().length < 3) e.address = 'Address is required';
  if (!intOk(v.bedrooms)) e.bedrooms = 'Whole number 0-50';
  if (!intOk(v.bathrooms)) e.bathrooms = 'Whole number 0-50';
  if (!numOk(v.area)) e.area = 'Area must be a positive number';
  if (!v.images.length) e.images = 'Choose at least one photo';
  return e;
}

export default function PropertyForm({ open, property, onClose, onSaved }) {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [v, setV] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [agents, setAgents] = useState([]);
  const [imgUrl, setImgUrl] = useState('');

  useEffect(() => {
    if (!open) return;
    setV(toForm(property)); setErrors({}); setFormError(''); setImgUrl('');
  }, [open, property]);

  useEffect(() => {
    if (!open || !isAdmin || agents.length) return;
    Promise.all([adminApi.users({ role: 'agent', limit: 100 }), adminApi.users({ role: 'admin', limit: 100 })])
      .then(([a, b]) => setAgents([...a.data.data, ...b.data.data]))
      .catch(() => {});
  }, [open, isAdmin, agents.length]);

  const set = (k) => (e) => {
    const val = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setV((s) => {
      const next = { ...s, [k]: val };
      if (errors[k]) setErrors((er) => ({ ...er, [k]: check(next)[k] || '' }));
      return next;
    });
    setFormError('');
  };

  const toggleImage = (src) => {
    setV((s) => ({ ...s, images: s.images.includes(src) ? s.images.filter((x) => x !== src) : [...s.images, src].slice(0, 20) }));
    setErrors((er) => ({ ...er, images: '' }));
  };
  const addUrl = () => {
    const u = imgUrl.trim();
    if (!u) return;
    if (!/^(\/|https?:\/\/)/.test(u)) { setErrors((er) => ({ ...er, images: 'Use a path like /images/x.jpg or a full https:// URL' })); return; }
    if (!v.images.includes(u)) toggleImage(u);
    setImgUrl('');
  };

  const submit = async (e) => {
    e.preventDefault();
    const errs = check(v);
    setErrors(errs);
    if (Object.keys(errs).length) {
      setFormError('Please fix the highlighted fields.');
      return;
    }
    const body = {
      title: v.title.trim(),
      description: v.description.trim(),
      price: Number(String(v.price).replace(/,/g, '')),
      type: v.type,
      status: v.status,
      city: v.city.trim(),
      address: v.address.trim(),
      bedrooms: v.bedrooms === '' ? 0 : Number(v.bedrooms),
      bathrooms: v.bathrooms === '' ? 0 : Number(v.bathrooms),
      ...(v.area !== '' && { area: Number(v.area) }),
      amenities: v.amenities.split(',').map((a) => a.trim()).filter(Boolean).slice(0, 40),
      images: v.images,
      featured: Boolean(v.featured),
      ...(isAdmin && v.agent && { agent: v.agent }),
    };
    setBusy(true); setFormError('');
    try {
      const { data } = property ? await propertyApi.update(property._id, body) : await propertyApi.create(body);
      onSaved(data.data, !property);
    } catch (err) {
      const { message, fieldErrors } = parseError(err);
      setErrors(fieldErrors); setFormError(message);
    } finally { setBusy(false); }
  };

  return (
    <Modal open={open} onClose={onClose} title={property ? 'Edit listing' : 'New listing'} subtitle={property ? property.title : 'Fill in the details buyers will see.'}>
      <form noValidate onSubmit={submit} className="flex flex-col gap-5">
        <Field label="Title" value={v.title} onChange={set('title')} error={errors.title} placeholder="e.g. Modern 2-bedroom apartment in Kilimani" maxLength={120} />
        <Field as="textarea" label="Description" value={v.description} onChange={set('description')} error={errors.description} maxLength={5000} placeholder="Layout, finishes, neighbourhood, parking…" />
        <div className="grid gap-5 sm:grid-cols-3">
          <Field label="Price (KES)" inputMode="numeric" value={v.price} onChange={set('price')} error={errors.price} hint={v.status === 'for-rent' ? 'Per month' : undefined} />
          <Field as="select" label="Type" value={v.type} onChange={set('type')}>
            {Object.entries(TYPE_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </Field>
          <Field as="select" label="Status" value={v.status} onChange={set('status')}>
            {Object.entries(STATUS_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </Field>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="City" value={v.city} onChange={set('city')} error={errors.city} placeholder="Nairobi" />
          <Field label="Address" value={v.address} onChange={set('address')} error={errors.address} placeholder="Street, estate" />
        </div>
        <div className="grid grid-cols-3 gap-3 sm:gap-5">
          <Field label="Bedrooms" inputMode="numeric" value={v.bedrooms} onChange={set('bedrooms')} error={errors.bedrooms} placeholder="0" />
          <Field label="Bathrooms" inputMode="numeric" value={v.bathrooms} onChange={set('bathrooms')} error={errors.bathrooms} placeholder="0" />
          <Field label="Area (m²)" inputMode="decimal" value={v.area} onChange={set('area')} error={errors.area} placeholder="120" />
        </div>
        <Field label="Amenities" value={v.amenities} onChange={set('amenities')} hint="Separate with commas, e.g. Parking, Gym, Borehole" />

        <fieldset>
          <legend className="label mb-[10px] text-[#8a8986]">Photos ({v.images.length} selected, first one is the cover)</legend>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
            {LIBRARY.map((src) => {
              const idx = v.images.indexOf(src);
              return (
                <button key={src} type="button" onClick={() => toggleImage(src)} aria-pressed={idx >= 0} aria-label={`Photo ${src.slice(-6, -4)}`}
                  className={`relative overflow-hidden transition-opacity ${idx >= 0 ? 'ring-2 ring-ink ring-offset-2' : 'opacity-60 hover:opacity-100'}`}>
                  <img src={src} alt="" loading="lazy" className="aspect-square w-full object-cover" />
                  {idx >= 0 && <span className="absolute left-1 top-1 flex size-[20px] items-center justify-center rounded-full bg-ink text-[10px] text-white">{idx + 1}</span>}
                </button>
              );
            })}
          </div>
          {v.images.filter((s) => !LIBRARY.includes(s)).map((s) => (
            <p key={s} className="mt-2 flex items-center gap-2 truncate text-[12px]">
              <span className="truncate">{s}</span>
              <button type="button" className="underline" onClick={() => toggleImage(s)}>remove</button>
            </p>
          ))}
          <div className="mt-3 flex gap-2">
            <input className="field h-[42px] text-[13px]" placeholder="Or add an image path / URL" value={imgUrl} onChange={(e) => setImgUrl(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addUrl(); } }} aria-label="Image path or URL" />
            <button type="button" onClick={addUrl} className="btn btn-outline h-[42px]">Add</button>
          </div>
          {errors.images && <p role="alert" className="mt-[7px] px-[22px] text-[13px] text-danger">{errors.images}</p>}
        </fieldset>

        <div className="flex flex-wrap items-center gap-6">
          <label className="flex items-center gap-3 text-[14px]">
            <input type="checkbox" checked={v.featured} onChange={set('featured')} className="size-[16px] accent-ink" />
            Featured on the home page
          </label>
        </div>
        {isAdmin && (
          <Field as="select" label="Listing agent" value={v.agent} onChange={set('agent')} hint={property ? undefined : 'Leave as yourself or assign an agent.'}>
            <option value="">{property ? 'Keep current agent' : 'Me (admin)'}</option>
            {agents.map((a) => <option key={a._id} value={a._id}>{a.name} · {a.role}</option>)}
          </Field>
        )}

        <div className="sticky bottom-0 -mx-1 flex flex-col gap-3 bg-white px-1 pt-2">
          <button type="submit" disabled={busy} className="btn btn-solid h-[52px] w-full">
            {busy && <Spinner size={14} />} {property ? 'Save changes' : 'Publish listing'}
          </button>
          <FormMessage>{formError}</FormMessage>
        </div>
      </form>
    </Modal>
  );
}
