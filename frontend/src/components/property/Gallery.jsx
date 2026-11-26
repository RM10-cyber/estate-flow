import { useCallback, useEffect, useRef, useState } from 'react';

/* Photo gallery: main 3:2 photo with round prev/next chips and a counter, thumbnail strip below.
   Arrow keys work when the gallery has focus; swipe on touch screens. */
export default function Gallery({ images = [], title }) {
  const photos = images.length ? images : ['/images/properties/property-01.jpg'];
  const [index, setIndex] = useState(0);
  const touchX = useRef(null);

  const go = useCallback((d) => setIndex((i) => (i + d + photos.length) % photos.length), [photos.length]);
  useEffect(() => { setIndex(0); }, [images]);

  const onKey = (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
  };

  const chip = 'chip absolute top-1/2 size-[40px] -translate-y-1/2 bg-white text-ink shadow-sm transition-transform hover:scale-105';

  return (
    <div>
      <div
        className="relative overflow-hidden bg-card outline-none"
        tabIndex={0}
        role="region"
        aria-roledescription="carousel"
        aria-label={`${title} photos`}
        onKeyDown={onKey}
        onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
        onTouchEnd={(e) => {
          if (touchX.current === null) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
          touchX.current = null;
        }}
      >
        {photos.map((src, i) => (
          <img
            key={src + i}
            src={src}
            alt={`${title}, photo ${i + 1} of ${photos.length}`}
            aria-hidden={i !== index}
            loading={i === 0 ? 'eager' : 'lazy'}
            className={`w-full object-cover transition-opacity duration-500 ${i === index ? 'relative opacity-100' : 'absolute inset-0 opacity-0'}`}
            style={{ aspectRatio: '3 / 2' }}
          />
        ))}
        {photos.length > 1 && (
          <>
            <button type="button" className={`${chip} left-3`} onClick={() => go(-1)} aria-label="Previous photo">
              <svg width="7" height="12" viewBox="0 0 7 12" aria-hidden><path d="M6 1L1 6l5 5" stroke="currentColor" fill="none" strokeWidth="1.4" /></svg>
            </button>
            <button type="button" className={`${chip} right-3`} onClick={() => go(1)} aria-label="Next photo">
              <svg width="7" height="12" viewBox="0 0 7 12" aria-hidden><path d="M1 1l5 5-5 5" stroke="currentColor" fill="none" strokeWidth="1.4" /></svg>
            </button>
            <span className="absolute bottom-3 right-3 rounded-pill bg-white px-3 py-[6px] text-[11px] text-ink" aria-live="polite">
              {index + 1} / {photos.length}
            </span>
          </>
        )}
      </div>
      {photos.length > 1 && (
        <div className="mt-[10px] grid grid-cols-4 gap-[10px] sm:grid-cols-6">
          {photos.map((src, i) => (
            <button
              key={src + i}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Show photo ${i + 1}`}
              aria-current={i === index}
              className={`overflow-hidden transition-opacity ${i === index ? 'opacity-100 ring-1 ring-current ring-offset-2' : 'opacity-55 hover:opacity-90'}`}
              style={{ '--tw-ring-offset-color': 'var(--site-bg)' }}
            >
              <img src={src} alt="" loading="lazy" className="w-full object-cover" style={{ aspectRatio: '3 / 2' }} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
