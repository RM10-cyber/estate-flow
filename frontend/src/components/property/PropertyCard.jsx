import { Link } from 'react-router-dom';
import RollText from '../layout/RollText';
import FavoriteButton from './FavoriteButton';
import { formatKES, priceSuffix, STATUS_LABEL, TYPE_LABEL } from '../../utils/format';

/* Property card in the template's portfolio-card style (ProjectCard.tsx): photo 3:2, caption
   20px below; caption row = code | title | "View property" (rolls on hover, desktop only).
   Added for listings: status pill + favourite chip on the photo, price and facts line. */
export default function PropertyCard({ property: p, index = 0, sizes }) {
  const facts = [
    TYPE_LABEL[p.type],
    p.bedrooms ? `${p.bedrooms} bed` : null,
    p.bathrooms ? `${p.bathrooms} bath` : null,
    p.area ? `${p.area.toLocaleString('en-KE')} m²` : null,
  ].filter(Boolean);

  return (
    <article className="group relative">
      <Link to={`/properties/${p._id}`} className="roll-host block" aria-label={`${p.title}, ${formatKES(p.price)}`}>
        <div className="relative overflow-hidden bg-card">
          <img
            src={p.images?.[0] || '/images/properties/property-01.jpg'}
            alt={p.title}
            loading="lazy"
            sizes={sizes}
            className="block w-full object-cover transition-transform duration-700 ease-roll group-hover:scale-[1.03]"
            style={{ aspectRatio: '3 / 2' }}
          />
          <span className={`absolute left-3 top-3 rounded-pill px-3 py-[6px] text-[10px] uppercase leading-none ${['sold', 'rented'].includes(p.status) ? 'bg-ink text-white' : 'bg-white text-ink'}`}>
            {STATUS_LABEL[p.status]}
          </span>
        </div>
        <div className="mt-5 flex items-start gap-5 text-[14px] font-medium leading-[1.25]">
          <p className="w-[52px] shrink-0 text-muted lg:w-[calc((100%-40px)*0.12)]">{`EF-${String(index + 1).padStart(2, '0')}`}</p>
          <div className="min-w-0 flex-1">
            <p className="truncate">{p.title}</p>
            <p className="mt-1 truncate text-muted">{p.city} · {facts.join(' · ')}</p>
          </div>
          <div className="shrink-0 text-right">
            <p className="whitespace-nowrap">{formatKES(p.price)}<span className="text-muted">{priceSuffix(p)}</span></p>
            <p className="mt-1 hidden justify-end whitespace-nowrap lg:flex"><RollText text="View property" /></p>
          </div>
        </div>
      </Link>
      <div className="absolute right-3 top-3">
        <FavoriteButton propertyId={p._id} size={34} />
      </div>
    </article>
  );
}

export function PropertyCardSkeleton() {
  return (
    <div aria-hidden>
      <div className="skeleton w-full" style={{ aspectRatio: '3 / 2' }} />
      <div className="mt-5 flex gap-5">
        <div className="skeleton h-[14px] w-[40px]" />
        <div className="flex-1 space-y-2"><div className="skeleton h-[14px] w-3/4" /><div className="skeleton h-[12px] w-1/2" /></div>
        <div className="skeleton h-[14px] w-[90px]" />
      </div>
    </div>
  );
}
