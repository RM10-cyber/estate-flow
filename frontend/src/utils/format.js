export const formatKES = (n) => `KES ${Number(n || 0).toLocaleString('en-KE')}`;

// Compact price for cards: KES 18.5M / KES 65K
export function formatPriceShort(n) {
  const v = Number(n || 0);
  if (v >= 1e6) return `KES ${(v / 1e6).toFixed(v % 1e6 === 0 ? 0 : 1)}M`;
  if (v >= 1e3) return `KES ${Math.round(v / 1e3)}K`;
  return `KES ${v}`;
}

export const isRental = (p) => p?.status === 'for-rent' || p?.status === 'rented';
export const priceSuffix = (p) => (isRental(p) ? ' / month' : '');

export const STATUS_LABEL = { 'for-sale': 'For sale', 'for-rent': 'For rent', sold: 'Sold', rented: 'Rented' };
export const TYPE_LABEL = { apartment: 'Apartment', house: 'House', villa: 'Villa', land: 'Land', commercial: 'Commercial' };

export const isAvailable = (p) => p && !['sold', 'rented'].includes(p.status);

export function formatLongDate(isoDate) {
  if (!isoDate) return '';
  return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  });
}

// Today's date (YYYY-MM-DD) in Nairobi time, `offset` days ahead
export function nairobiDate(offset = 0) {
  const d = new Date(Date.now() + 3 * 3600 * 1000);
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}

export const pad2 = (n) => String(n).padStart(2, '0');
export const listingCode = (index) => `EF-${pad2(index + 1)}`;
