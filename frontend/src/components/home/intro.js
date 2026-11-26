/* Entry animation timing, copied from the template (real-estate-template/components/home/intro.ts).
   Desktop only (> 1024px wide). Phones/tablets: no intro at all. prefers-reduced-motion: a plain fade.
   Times are seconds from the window load event (or from mount after a client-side navigation). */
export const INTRO_MIN_WIDTH = 1025;
export const INTRO_DELAY_S = 1; // timeline delay after load
export const SLIDE_DUR_S = 0.6; // each photo drops in, power2.out, one after another
export const SLIDE_FROM_PX = -1200; // photos start 1200px above (inside the 0.4-scaled box)
export const BOX_SCALE_FROM = 0.4; // photo box starts at 40%, centred under the nav
export const GROW_DUR_S = 1; // title block 0 -> 45vh + box 0.4 -> 1 together, power1.out
export const NAV_FROM_Y_PX = -100; // nav chips drop in with the title
export const NAV_DUR_S = 0.5;
export const CHAR_FROM_Y_PX = 400; // title chars rise from behind the photo
export const CHAR_DUR_S = 2; // power4.out
export const CHAR_SPAN_S = 0.98; // last title char starts 0.98s after the first
export const FOCUS_STAGGER_S = 0.02; // photo labels fade in per char
export const FOCUS_DUR_S = 0.5;
export const FOCUS_AT_FROM_END_S = 2.5; // labels start 2.5s before the title chars finish
export const REDUCED_FADE_S = 0.6;
export const INTRO_TOTAL_S = INTRO_DELAY_S + SLIDE_DUR_S * 5 + GROW_DUR_S + CHAR_SPAN_S + CHAR_DUR_S;
