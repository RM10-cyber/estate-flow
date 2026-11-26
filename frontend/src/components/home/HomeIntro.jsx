import { useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import * as T from './intro';

gsap.registerPlugin(ScrollTrigger);

/* Animated hero, copied from the template (components/home/HomeIntro.tsx), Next.js -> React:
   title block (45vh under the nav, title 13vw) + a full-bleed photo box with 5 stacked photos and
   three labels on top. Desktop entry: photos drop into a 40% box one after another, the box grows to
   full size, the nav chips drop in, the title chars rise from behind the photo, the labels fade in.
   Phones: 40vh title + 60vh photo, no intro. Added for EstateFlow: any click, key or wheel skips the
   intro (the template locks scrolling for ~8 s on every desktop load). */
export const TITLE = 'EstateFlow';
export const LABELS = ['Apartments', 'Houses & villas', 'Land & commercial'];
// local photos only (no hotlinks); the last one stays on top and is the only one on phones
export const SLIDES = [
  '/images/properties/property-03.jpg',
  '/images/properties/property-07.jpg',
  '/images/properties/property-11.jpg',
  '/images/properties/property-06.jpg',
  '/images/hero.jpg',
];

const chars = (s, cls) =>
  s.split(/(\s+)/).map((w, wi) =>
    /^\s+$/.test(w) ? (
      w
    ) : (
      <span key={wi} className="inline-block whitespace-nowrap">
        {[...w].map((c, ci) => (
          <span key={ci} className={cls} aria-hidden>
            {c}
          </span>
        ))}
      </span>
    ),
  );

export default function HomeIntro() {
  const root = useRef(null);

  useGSAP(
    () => {
      const top = root.current.closest('.home-top');
      if (!top) return undefined;
      const finish = () => {
        top.dataset.intro = 'done';
        ScrollTrigger.refresh();
      };
      const desktop = window.innerWidth >= T.INTRO_MIN_WIDTH;
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!desktop || reduced) {
        requestAnimationFrame(finish); // phones: nothing to play; reduced motion: CSS fade
        return undefined;
      }

      const q = gsap.utils.selector(top);
      const slides = q('.hi-slide');
      const titleChars = q('.hi-char');
      const html = document.documentElement;
      const prevRestore = history.scrollRestoration;
      history.scrollRestoration = 'manual';
      window.scrollTo(0, 0);
      const lock = [html.style.overflow, document.body.style.overflow];
      html.style.overflow = 'hidden';
      document.body.style.overflow = 'hidden';
      const unlock = () => {
        html.style.overflow = lock[0];
        document.body.style.overflow = lock[1];
        history.scrollRestoration = prevRestore;
      };

      const tl = gsap.timeline({
        paused: true,
        delay: T.INTRO_DELAY_S,
        onComplete: () => {
          gsap.set([...slides, ...titleChars, ...q('.hi-focus-c'), ...q('.hi-box,.hi-block,.hi-title'), ...q('.hi-nav .nav-chip')], { clearProps: 'all' });
          unlock();
          finish();
          removeSkip();
        },
      });
      tl.to(slides[0], { y: 0, duration: T.SLIDE_DUR_S, ease: 'power2.out' })
        .to(slides.slice(1), { y: 0, duration: T.SLIDE_DUR_S, stagger: T.SLIDE_DUR_S, ease: 'power2.out' })
        .to(q('.hi-block'), { height: '45vh', duration: T.GROW_DUR_S, ease: 'power1.out' })
        .to(q('.hi-box'), { scale: 1, duration: T.GROW_DUR_S, ease: 'power1.out' }, '<')
        .set(q('.hi-title'), { opacity: 1 })
        .to(q('.hi-nav .nav-chip'), { y: 0, opacity: 1, duration: T.NAV_DUR_S, ease: 'power1.out' })
        .to(titleChars, { y: 0, duration: T.CHAR_DUR_S, stagger: titleChars.length > 1 ? T.CHAR_SPAN_S / (titleChars.length - 1) : 0, ease: 'power4.out' }, '<')
        .to(q('.hi-focus-c'), { opacity: 1, duration: T.FOCUS_DUR_S, stagger: T.FOCUS_STAGGER_S, ease: 'power4.out' }, `-=${T.FOCUS_AT_FROM_END_S}`);

      // skip: jump to the end state on the first user input
      const skip = () => { if (tl.progress() < 1) tl.progress(1); };
      const events = ['wheel', 'keydown', 'pointerdown', 'touchstart'];
      const removeSkip = () => events.forEach((e) => window.removeEventListener(e, skip));
      events.forEach((e) => window.addEventListener(e, skip, { passive: true }));

      // starts on window "load"; after a client-side navigation the page is already loaded
      const play = () => tl.play();
      if (document.readyState === 'complete') play();
      else window.addEventListener('load', play, { once: true });

      return () => {
        window.removeEventListener('load', play);
        removeSkip();
        tl.kill();
        unlock();
      };
    },
    { scope: root },
  );

  return (
    <div ref={root} data-home="hero">
      {/* title block */}
      <div className="hi-block relative z-0 flex h-[40vh] flex-col justify-end min-[1025px]:h-[45vh]">
        <h1 className="hi-title text-center text-[13vw] font-medium leading-none tracking-[-0.01em]" aria-label={`${TITLE}: homes across Kenya`}>
          {chars(TITLE, 'hi-char')}
        </h1>
      </div>

      {/* photo box */}
      <div className="hi-box relative z-10 h-[60vh] overflow-hidden min-[1025px]:h-screen">
        {SLIDES.map((src, i) => (
          <div key={src} className={`hi-slide absolute inset-0 ${i < SLIDES.length - 1 ? 'hidden min-[1025px]:block' : ''}`}>
            <img src={src} alt="" fetchpriority={i === SLIDES.length - 1 ? 'high' : undefined} className="h-full w-full object-cover" draggable={false} />
          </div>
        ))}
        <div className="absolute inset-x-[15px] top-[15px] grid grid-cols-3 text-[10px] font-medium uppercase leading-[10px] text-white min-[1025px]:inset-x-5 min-[1025px]:top-5 min-[1025px]:text-[14px] min-[1025px]:leading-[14px]">
          {LABELS.map((l, i) => (
            <h2 key={l} aria-label={l} className={i === 0 ? 'text-left' : i === 1 ? 'text-center' : 'text-right'}>
              {chars(l, 'hi-focus-c')}
            </h2>
          ))}
        </div>
      </div>
    </div>
  );
}
