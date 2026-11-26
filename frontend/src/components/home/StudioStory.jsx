import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(ScrollTrigger);

// fonts: Newsreader / Inter from @fontsource (Tailwind font-serif / font-sans) instead of next/font
const serif = { className: "font-serif" };
const sans = { className: "font-sans" };

/* ===============================================================
   TUNING
   p = wheel notches (TICK_PX each) since the section top reached the
   viewport top (= ref/normal.mp4 at 0.0s: heading top at 29% of the
   screen). Before that (p < 0) the whole stage scrolls in with the page.
   All sizes are fractions of the viewport width W or height H.
================================================================ */
const TICK_PX = 100;

// Values below are from the live site (ref/live/measurements.json, 1440x810, 100px notches).
// There, photos, the centre title, stats and the left ring all move at page speed (0.1235H per notch);
// only the photos are damped in time (SMOOTHING).

// --- timeline (notches) ---
const P_FLAT0 = 4.6; // arc starts flattening into a slanted line (measured: still a bowl at n5, cards 0.194W)
const P_FLAT1 = 5.3; // line reached
const P_FOLD = 5.05; // line sags into a V (live screenshot n5.5: V complete)
const D_FOLD = 0.45;
const P_FLY = P_FOLD + D_FOLD; // V swings into the ring
const D_FLY = 1.05; // V -> band (n6, live screenshot) -> J/C curl (n6.5) -> ring closed ~n6.55
const RING_SETTLE = { before: 0.3, after: 0.5, squash: 0.1, dx: -0.02 }; // notches, fraction of R, W: ring closes narrow, settles by n7 (live n6.5)
// ring closed at P_FLY + D_FLY = 6.55 (measured: nearly closed at 6.5, top photo 0.31H)
const P_U = 16.65; // U phase: the ring keeps riding the page but its spin reverses (live fine samples: forward to 16.6, backward from 16.7)
const P_COLLAPSE = 18.9; // the photos still on the U gather into the pile from here to P_CLUSTER1
const P_SPIN_END = 19.3; // the U keeps spinning until here (live 0.1-notch samples: top-left photo still travelling at n19.2)
const RING_RISE_END = 18.7; // the U stops riding up the page here (live n18.7-19.2: centre photos hold ~0.37-0.40H)
const RING_GLIDE = 0.1; // notches of glide after it stops
const RING_SINK = 0.45; // then it sinks, notches of travel per notch
const U_STRETCH = { k: 1.1, y0: 0.3, max: 0.4 }; // after it stops rising the U deepens: y scaled about y0 (H) by 1 + k * notches, capped at max notches (live n18.8-19.2)
const P_DROP = 17; // photos on the bottom-left of the U at this notch fall off the screen
const COIL = { at: 19.5, cx: 0.32, cy: 0.45, R: 0.21, squash: 0.55, n: 10, grow: 0.5, grow0: 0.3, lead: 0.3, growFrom: 19.2, turn: 0.4 }; // the U has shrunk into this small flattened spiral by "at" (W, H, W, y scale, photos per turn, radius growth per half turn (outer end left), notches the right side starts early, growth starts, extra clockwise turn (rad); live n19-19.5)
const HEAP_SQUASH = 0.8; // the heap is a little flatter than round (live screenshot n20)
const DROP = { from: -180, to: -115, first: -167, lead: -0.05, lag: 0.005, ease: 0.15, vx: -0.12, vy: 0.5, ay: 0.4, back: 19.7 }; // deg window, notches (+lag per deg further up the arm), W/H per notch (live n17-18.3)
const U_TILT = { from: 18.2, to: 18.6, angle: 0.035, dx: 0 }; // U tips (rad, about the pile point) and slides left before collapsing (live n18.5)
const P_CLUSTER1 = 20; // loose pile complete (measured n20: pile at 0.29W, 0.62H)
const P_STATS = 21.5; // pile unrolled into the big left ring (live n21-22)
const TAKEBACK_DELAY = 0.2; // notches after P_CLUSTER1 before the U-phase spin is taken back (live n21: photos lag ~0.2 notch)
const UNROLL_CX_POW = 1.5; // ease-out power of the ring centre moving to the left edge during the unroll
const PEEL = { start: 19.75, step: 0.35, step2: 0.2, stepAt: 2, dur: 0.5, first: -2, spin: 2, spinFrom: 19.8, spinTo: 21.5, heapX: 0.22, sink1: 0.25, sink2: 0.5, hold: 21.4 };
// ^ notches; peel order by final stats-ring slot (first = slot that peels at start); whole slots the left ring turns while
//   the photos peel (keeps the phase); heap x (W) and sink (H per notch: first notch / after); early arrivals sit
//   no higher: the left ring holds still until hold, then rides the page (live n20.5-21.4: arrivals at ~0.70H)
const P_END = 36; // section unpins (live: left ring leaves ~n37)

// --- speeds ---
const ARC_FLOW = 0.335; // arc/line/V travel, photo slots per notch (live: 1/3)
const RING_FLOW = 0.335; // ring + left ring spin, slots per notch (live: -7.1 deg/notch = 0.335 x 360/17)
const RING_FLOW_U = -1.27; // slots per notch during the U: reversed (live 0.1-notch samples: +27 deg/notch)
const RING_PHASE = -0.24; // slots of chain travel taken back during the fly, so the ring phase matches live (top photo at -2 deg at n7)
const HEAD_SPEED = 1; // heading + arc: px per scrolled px (normal page scroll)
const SMOOTHING = 1.2; // s of time damping on the photos only; text stays 1:1 (live: ~1.4s to settle)

// --- heading ---
const HEAD_TOP = 0.237; // heading top at notch 0, fraction of H (live)

// --- arc: a plain circle, the photos ride it while it scrolls with the page ---
const ARC_CARD = 0.197; // live n0-4: 0.195-0.200W
const ARC_GAP = 0.25; // centre spacing along the arc (live: x spacing 0.237W)
const ARC_K = 0.75; // curvature, rad per W (live fit R = 1.335W; tilt -20 at x .61, -30 at .85, -33 at .92)
const ARC_X0 = 0.16; // lowest (flat) point of the arc
const ARC_Y0 = 1.022; // its photo-centre y at notch 0 (live page coords)
const ARC_RISE = 1; // arc rises at page speed (live: static in page coords n0-4)
const ARC_U_LOW = -1.857; // slot phase: centres at x 0.37 / 0.61 / 0.84 at notch 0 (live)
const ARC_PHI_MAX = Math.PI / 2; // far slots leave straight up instead of spiralling back over the top

// --- slanted line (ref/n 2.9s, ref/s 9-11s) ---
const LINE_CARD = 0.19; // measured n5: cards still 0.194W while the arc flattens
const LINE_GAP = 0.215; // measured n5: x spacing 0.215W
const LINE_X = 0.64; // measured n5: photos stop drifting left (x 0.26 / 0.47 / 0.69)
const LINE_Y = 0.45; // measured n5: middle photo at 0.44H, arc tilts +10 deg and sinks
const LINE_ANGLE = 0; // rad at the line anchor (live n5: middle card -4 deg)
const LINE_K = 0.7; // curvature, rad per W (live n5: cards +7 / -4 / -13 deg)
const LINE_TILT = -0.3; // rad: the line climbs steeper than its cards are turned (live n5: y 0.48 / 0.44 / 0.31, cards +7 / -4 / -13 deg)

// --- V fold (ref/s 11.2-11.6s) ---
const V_CARD = 0.15; // live screenshot n5.5
const V_GAP = 0.17; // live n5.5: photos just touch, overlap only at the vertex
const V_X = 0.57; // vertex (live n5.5)
const V_Y = 0.85;
const V_ALPHA = 0.68; // arm angle from horizontal, rad (live n5.5: both arms ~39 deg)
const V_CLOSE = 0.75; // during the fly the right arm steepens to near-vertical (live n5.8: x ~0.78W)
const V_CLOSE_L = 0.1; // the left arm steepens only this much (rad; live n5.8: ~44 deg)
const V_HOLD = 0.3; // fraction of the fly the V holds before it turns into the band (live: V at n5.8, band at n6)
const V_DRIFT = 0.04; // vertex drifts right by this (W) while the right arm steepens ...
const V_DROP = 0.15; // ... and sinks by this (H) to the bottom edge (live n5.8: vertex ~0.6W 1.0H)
const FLY_SWING_AT = 0.4; // fraction of the fly spent closing the V; the swing into the ring overlaps its end
const V_U0 = 0.3; // chain slot at the vertex
const FOLD_STAGGER = 0.35; // middle sags first
// --- diagonal band between the V and the ring: one evenly spaced chain, no bunching ---
const BAND_AT = 0.45; // fraction of the fly at which the V has become the band (live screenshot n6: band, right end starting to curl down)
const BAND = { ax: 0.15, ay: -0.06, bx: 0.67, by: 0.52, gap: 0.17, card: 0.135 }; // a = top-left, b = bottom-right (W, H); live n6: ~32 deg through 0.45W 0.29H, gaps between photos
const HOOK = { at: 0.3, len: 0.06, turn: 2.55, from: 0.25, to: 0.8 }; // W from the band middle, W, rad, fly fractions (live screenshot n6: bend at 0.67W 0.48H, next photos head back left)

// --- rings: [cx/W, cy/H, R/W, card/W] ---
const N = 17;
const RING_U_OFF = 0; // ring slot of chain slot 0 (the curl anchor lands on the ring top)
const RING = { cx: 0.5, R: 0.429, card: 0.108 }; // live n7-16: true circle, tangential cards
const RING_CY0 = 1.931; // ring centre = centre title block centre, page y at notch 0 (fraction of H); moves at page speed
const RING_CY_HOLD = 1.07; // the ring closes here and waits until the page path reaches it (live 640-700px)
const TEXT_DY = -0.003; // centre title block sits this far above the ring centre (live)
const CLUSTER = { cx: 0.27, cy: 0.64, R: 0.11, card: 0.105 }; // loose coil, left (live screenshots n19.5-20.5: ring-like, radius ~0.2W)
const STATS_RING = { cx: 0.003, R: 0.428, card: 0.108 }; // live n23-36
const STATS_RING_CY0 = 4.107; // left ring centre page y at notch 0 = middle of the stats column (live)
const LOOSE_XY = 0.065; // cluster jitter
const LOOSE_ROT = 0.4; // rad: cards in the pile stay fairly upright (live screenshots n20-20.5)
const PILE_UNTWIST = 0.9; // in the pile, cards lose this much of their tangential (rosette) rotation

// --- stats ---
const STAT_X = 0.538; // live
const STAT_TOP0 = 3.228; // "15+" top, page y at notch 0 (fraction of H, live)
const STAT_GAP = 0.4775; // fraction of H (live)
const ACTIVE_LINE = 0.495; // a stat is active once its box top is above this (fraction of H; live: 45+ lit, 15+ dim when their centres are 0.04H lower)
const LAST_STAT_HOLD = 0.3; // the last stat stays lit this many stat-gaps past the active line, then dims (live: white at 0.40H, dim by 0.15H)

const CARD_ASPECT = 1.04;

// local photos (no hotlinks): the 16 listing photos, the first one repeated for the 17th card
const photos = Array.from({ length: 17 }, (_, i) => `/images/properties/property-${String((i % 16) + 1).padStart(2, "0")}.jpg`);

const DEFAULT_STATS = [
  { n: "15", a: "Homes", b: "listed" },
  { n: "6", a: "Cities", b: "covered" },
  { n: "24h", a: "To confirm", b: "a viewing" },
  { n: "0", a: "Fees to", b: "browse" },
];

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const lerp = (a, b, t) => a + (b - a) * t;
const inOut = (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
const prog = (p, a, b) => clamp01((p - a) / (b - a));
const wrap = (u) => u - N * Math.floor((u + N / 2) / N); // -> [-N/2, N/2)
// deterministic per-photo noise in [-1, 1]
const noise = (i, k) => {
  const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
};

// Pose = { x, y, r (radians), w (card width px) }
const mix = (a, b, e) => ({
  x: lerp(a.x, b.x, e),
  y: lerp(a.y, b.y, e),
  r: lerp(a.r, b.r, e),
  w: lerp(a.w, b.w, e),
});

// Point on a curve of constant curvature k (rad per px), length s from the anchor,
// heading starting at phi0. Screen y points down, negative angles turn upwards.
const along = (s, k, phi0) => {
  if (Math.abs(k) < 1e-9) return { dx: s * Math.cos(phi0), dy: s * Math.sin(phi0), phi: phi0 };
  const phi = phi0 + k * s;
  return {
    dx: (Math.sin(phi) - Math.sin(phi0)) / k,
    dy: -(Math.cos(phi) - Math.cos(phi0)) / k,
    phi,
  };
};

// Arc: circle of curvature ARC_K/W from its flat point, straight once it is vertical.
const arcAlong = (s, W) => {
  const k = -ARC_K / W;
  const sMax = (ARC_PHI_MAX / ARC_K) * W;
  if (s <= sMax) return along(s, k, 0);
  const e = along(sMax, k, 0);
  return { dx: e.dx + (s - sMax) * Math.cos(e.phi), dy: e.dy + (s - sMax) * Math.sin(e.phi), phi: e.phi };
};

// RingParams = { cx, cy, R, card } in px

/* "Studio story", copied from the template (components/StudioStory.tsx), Next.js -> React.
   A tall pinned section: 17 photo cards ride an arc, flatten into a line, fold into a V, close into a
   spinning ring around the centre title, collapse into a pile and unroll into a ring on the left edge
   while the stats scroll past. All motion constants above are unchanged from the template.
   EstateFlow copy and live numbers (stats prop) replace the template studio text. */
export default function StudioStory({ stats = DEFAULT_STATS }) {
  const sectionRef = useRef(null);
  const stageRef = useRef(null);
  const photoRefs = useRef([]);
  const foundRef = useRef(null);
  const statRefs = useRef([]);

  useGSAP(
    () => {
      const section = sectionRef.current;
      const stage = stageRef.current;
      if (!section || !stage) return;

      const setHeight = () => {
        section.style.height = `${window.innerHeight + P_END * TICK_PX}px`;
      };
      setHeight();
      ScrollTrigger.addEventListener("refreshInit", setHeight);

      // pRaw drives the photos (damped), ptRaw the text (exact scroll)
      const render = (pRaw, ptRaw = pRaw) => {
        const W = stage.clientWidth;
        const H = stage.clientHeight;
        const p = Math.min(P_END, Math.max(-H / TICK_PX - 1, pRaw));
        const pt = Math.min(P_END, Math.max(-H / TICK_PX - 1, ptRaw));
        const pinned = Math.max(0, p) * TICK_PX; // px scrolled while pinned

        // ---- chain travel: never stops ----
        // In the U phase the spin reverses (live: from n16.65, +27 deg/notch). Only the fractional part of
        // that extra travel is taken back while the pile unrolls, so the stats ring keeps its measured slots.
        const uExtra = (RING_FLOW_U - RING_FLOW) * (P_SPIN_END - P_U) - RING_FLOW * (P_CLUSTER1 - P_SPIN_END);
        const uTakeBack = uExtra - Math.floor(uExtra); // take back towards the stats ring edge (live n20.8-21.2: photos keep flowing left)
        const flowAt = (q) =>
          ARC_FLOW * Math.min(q, P_FOLD) +
          RING_FLOW * Math.max(0, q - P_FOLD) +
          RING_PHASE * prog(q, P_FOLD, P_FLY + D_FLY) +
          (RING_FLOW_U - RING_FLOW) * Math.max(0, Math.min(q, P_SPIN_END) - P_U) -
          RING_FLOW * Math.max(0, Math.min(q, P_CLUSTER1) - P_SPIN_END) - // the spin stalls while the U collapses
          uTakeBack * inOut(prog(q, P_CLUSTER1 + TAKEBACK_DELAY, P_STATS)) +
          PEEL.spin * inOut(prog(q, PEEL.spinFrom, PEEL.spinTo)); // peeled photos run up and off the top-left
        const flow = flowAt(p);
        const flowD = flowAt(P_DROP);
        const flowEnd = flowAt(P_STATS);

        // ---- layouts (u = slot on the chain, 0 = middle of the screen) ----
        const arc = (u) => {
          const { dx, dy, phi } = arcAlong((u - ARC_U_LOW) * ARC_GAP * W, W);
          return {
            x: ARC_X0 * W + dx,
            y: ARC_Y0 * H + dy - pinned * HEAD_SPEED * ARC_RISE,
            r: phi,
            w: ARC_CARD * W,
          };
        };
        const line = (u) => {
          const { dx, dy, phi } = along(u * LINE_GAP * W, -LINE_K / W, LINE_ANGLE + LINE_TILT);
          return { x: LINE_X * W + dx, y: LINE_Y * H + dy, r: phi - LINE_TILT, w: LINE_CARD * W };
        };
        const vClose = inOut(clamp01(((p - P_FLY) / D_FLY) / FLY_SWING_AT));
        const vAlpha = V_ALPHA + V_CLOSE * vClose;
        const vee = (u, alphaR = vAlpha) => {
          const d = (u - V_U0) * V_GAP * W;
          const alpha = d < 0 ? V_ALPHA + V_CLOSE_L * vClose : alphaR; // the right arm swings up, the left barely steepens (live n5.8)
          const c = V_GAP * W * 0.6; // rounds the vertex
          const sd = Math.sqrt(d * d + c * c) - c;
          return {
            x: (V_X + V_DRIFT * vClose) * W + d * Math.cos(alpha),
            y: (V_Y + V_DROP * vClose) * H - sd * Math.sin(alpha),
            r: -Math.min(alpha, V_ALPHA) * Math.tanh(d / (c * 1.2)), // cards keep their ~35 deg tilt when the arms steepen (ref/slow2 8fps 21)
            w: V_CARD * W,
          };
        };
        const ring = (u, g) => {
          const a = (2 * Math.PI * (u + RING_U_OFF)) / N;
          return { x: g.cx + g.R * Math.sin(a), y: g.cy - g.R * Math.cos(a), r: a, w: g.card };
        };

        // ---- ring family keyframes (px) ----
        const kRing = (cy) => ({ cx: RING.cx * W, cy, R: RING.R * W, card: RING.card * W });
        const kCl = { cx: CLUSTER.cx * W, cy: CLUSTER.cy * H, R: CLUSTER.R * W, card: CLUSTER.card * W };
        const kSt = {
          cx: STATS_RING.cx * W,
          cy: STATS_RING_CY0 * H - p * TICK_PX, // page speed
          R: STATS_RING.R * W,
          card: STATS_RING.card * W,
        };
        const mixRing = (a, b, e) => ({
          cx: lerp(a.cx, b.cx, e),
          cy: lerp(a.cy, b.cy, e),
          R: lerp(a.R, b.R, e),
          card: lerp(a.card, b.card, e),
        });
        // ring centre: waits at RING_CY_HOLD while it closes, then rides the page with the text
        const pRise = p < RING_RISE_END ? p : RING_RISE_END + RING_GLIDE * (1 - Math.exp(-(p - RING_RISE_END) / RING_GLIDE)) - RING_SINK * (p - RING_RISE_END); // the U stops rising (live n18.85)
        const ringCy = Math.min(RING_CY_HOLD * H, RING_CY0 * H - pRise * TICK_PX);
        // The ring keeps riding the page; from P_U its photos peel off the bottom-left of the U,
        // one after another in chain order, and gather in the loose pile (measured n17-20).
        const unroll = prog(p, P_CLUSTER1, P_STATS);
        const g =
          p < P_CLUSTER1
            ? kRing(ringCy)
            : {
                ...mixRing(kCl, kSt, inOut(unroll)),
                cx: lerp(kCl.cx, kSt.cx, 1 - Math.pow(1 - unroll, UNROLL_CX_POW)), // centre reaches the edge early (live n21)
              };

        const eFlat = inOut(prog(p, P_FLAT0, P_FLAT1));
        const fold = (p - P_FOLD) / D_FOLD;
        const fly = (p - P_FLY) / D_FLY;

        const off = (q) => {
          const m = q.w;
          return q.x < -m || q.x > W + m || q.y < -m || q.y > H + m;
        };

        photoRefs.current.forEach((el, i) => {
          if (!el) return;
          const u = wrap(i - N / 2 + 0.5 - flow);
          let pose;
          let hidden = false;

          if (p < P_FLY) {
            pose = eFlat > 0 ? mix(arc(u), line(u), eFlat) : arc(u);
            if (fold > 0) {
              const span = Math.min(1, Math.abs(u - V_U0) / 4);
              const e = inOut(clamp01(fold * (1 + FOLD_STAGGER) - FOLD_STAGGER * span));
              pose = mix(pose, vee(u), e);
            }
          } else {
            const loosen = (q, k) => ({
              x: q.x + noise(i, 1) * LOOSE_XY * W * k,
              y: q.y + noise(i, 2) * LOOSE_XY * H * k,
              r: q.r + noise(i, 3) * LOOSE_ROT * k,
              w: q.w,
            });
            // pile card: tangential angle a -> a - k sin a (continuous, k=PILE_UNTWIST in the pile)
            const untwist = (q, k) => ({ ...q, r: q.r - k * Math.sin(q.r) });
            let ringPose = ring(u, g);
            if (p > U_TILT.from && p < P_CLUSTER1) {
              // the U tips down to the right about the pile point just before it collapses (live n18.5)
              const k = inOut(prog(p, U_TILT.from, U_TILT.to));
              const th = U_TILT.angle * k;
              const px = CLUSTER.cx * W, py = CLUSTER.cy * H;
              const rx = ringPose.x - px, ry = ringPose.y - py;
              ringPose = {
                ...ringPose,
                x: px + rx * Math.cos(th) - ry * Math.sin(th) + U_TILT.dx * W * k,
                y: py + rx * Math.sin(th) + ry * Math.cos(th),
                r: ringPose.r, // cards keep their angle (live)
              };
            }
            if (p >= P_CLUSTER1) {
              // The pile stays a compact heap and sinks; photos peel off it one at a time onto the stats
              // ring, the top slot first, then each next slot clockwise (live screenshots n20-21.5).
              const dp = p - P_CLUSTER1;
              const kHeap = {
                ...kCl,
                cx: lerp(CLUSTER.cx, PEEL.heapX, Math.min(1, dp)) * W,
                cy: (CLUSTER.cy + PEEL.sink1 * Math.min(1, dp) + PEEL.sink2 * Math.max(0, dp - 1)) * H,
              };
              const hq = ring(u, kHeap);
              hq.y = kHeap.cy + (hq.y - kHeap.cy) * HEAP_SQUASH;
              const heap = loosen(untwist(hq, PILE_UNTWIST), 1);
              const kEnd = wrap(i - N / 2 + 0.5 - flowEnd) + RING_U_OFF; // final stats-ring slot, 0 = top, + = clockwise
              const n = Math.max(0, kEnd - PEEL.first); // peel order
              const t0 = PEEL.start + PEEL.step * Math.min(n, PEEL.stepAt) + PEEL.step2 * Math.max(0, n - PEEL.stepAt); // speeds up (live)
              const slot = ring(u, kSt);
              slot.y -= Math.max(0, PEEL.hold - p) * TICK_PX;
              const ts = Math.max(t0, P_CLUSTER1); // nothing peels before the heap exists (continuous at P_CLUSTER1)
              ringPose = mix(heap, slot, inOut(prog(p, ts, t0 + PEEL.dur)));
            }
            else if (p > P_U) {
              // Photos on the bottom-left of the U at P_DROP fall off the screen down-left, one after
              // another (live n17-18.3); the others ride the U and collapse into the pile together.
              const uD = wrap(i - N / 2 + 0.5 - flowD);
              const aD = (360 * (uD + RING_U_OFF)) / N; // deg, 0 = top, -90 = left, +-180 = bottom
              if (aD > DROP.from && aD <= DROP.to) {
                const t0 = P_DROP + DROP.lead + DROP.lag * Math.max(0, aD - DROP.first); // higher up the arm = later
                const dt = Math.max(0, p - t0);
                const fall = dt * inOut(Math.min(1, dt / DROP.ease));
                ringPose = { ...ringPose, x: ringPose.x + DROP.vx * W * fall, y: ringPose.y + (DROP.vy * fall + 0.5 * DROP.ay * dt * dt) * H };
              }
              // the U gathers into the pile while it keeps spinning (live n18.7-19.5); dropped photos stay
              // off-screen and only rejoin the pile from DROP.back (live: nothing re-enters at the bottom left)
              const dropped = aD > DROP.from && aD <= DROP.to;
              if (p > RING_RISE_END) {
                const st = 1 + U_STRETCH.k * Math.min(p - RING_RISE_END, U_STRETCH.max);
                ringPose = { ...ringPose, y: U_STRETCH.y0 * H + (ringPose.y - U_STRETCH.y0 * H) * st };
              }
              // The U shrinks into a small, flattened ring of overlapping photos (the coil, live n19.5), and
              // the coil into the heap; dropped photos stay off-screen and only rejoin from DROP.back.
              // the right side of the U pulls in first (live n18.7-19: right arm near-vertical at 0.75W)
              const auNow = (2 * Math.PI * (u + RING_U_OFF)) / N;
              const dNow = Math.atan2(Math.sin(auNow - Math.PI), Math.cos(auNow - Math.PI)); // < 0: right side
              const wStart = P_COLLAPSE + COIL.lead * Math.min(0, dNow / Math.PI) * 2;
              const w = dropped ? inOut(prog(p, DROP.back, P_CLUSTER1)) : inOut(prog(p, wStart, COIL.at));
              if (w > 0) {
                const c = inOut(prog(p, COIL.at, P_CLUSTER1)); // coil -> heap
                const gK = mixRing({ cx: COIL.cx * W, cy: COIL.cy * H, R: COIL.R * W, card: CLUSTER.card * W }, kCl, c);
                // coil: a spiral, COIL.n photos per turn, spread about the bottom of the U; it relaxes into the heap ring
                const au = (2 * Math.PI * (u + RING_U_OFF)) / N;
                const d = Math.atan2(Math.sin(au - Math.PI), Math.cos(au - Math.PI)); // from the U bottom, (-pi, pi]
                const spread = lerp(N / COIL.n, 1, c);
                const gr = lerp(COIL.grow0, -COIL.grow, inOut(prog(p, COIL.growFrom, COIL.at))); // left arm outer at n19, outer end on the left by n19.5 (live)
                const rr = gK.R * (1 + lerp(gr, 0, c) * (d / Math.PI));
                const ac = Math.PI + d * spread + COIL.turn * inOut(prog(p, COIL.growFrom, COIL.at)) * (1 - c);
                const q = { x: gK.cx + rr * Math.sin(ac), y: gK.cy - rr * Math.cos(ac), r: ac, w: gK.card };
                q.y = gK.cy + (q.y - gK.cy) * lerp(COIL.squash, HEAP_SQUASH, c);
                const target = loosen(untwist(q, PILE_UNTWIST * c), c);
                ringPose = { x: lerp(ringPose.x, target.x, w), y: lerp(ringPose.y, target.y, w), r: lerp(ringPose.r, target.r, w * w), w: lerp(ringPose.w, target.w, w) }; // cards turn late (live n19)
              }
            }
            if (fly < 1) {
              // One continuous chain the whole way: every photo shares the same progress and keeps
              // its chain slot u, evenly spaced. V -> straight diagonal band -> curvature grows
              // 0 -> 1/R (")" bow, C) -> closed ring. The C's open ends sit at the bottom, off screen.
              const bandX = ((BAND.ax + BAND.bx) / 2) * W;
              const bandY = ((BAND.ay + BAND.by) / 2) * H;
              const bandH = Math.atan2((BAND.by - BAND.ay) * H, (BAND.bx - BAND.ax) * W);
              const e = fly < BAND_AT ? 0 : inOut(prog(fly, BAND_AT, 1)); // band -> curl -> ring
              // past the band's lower-right end the chain hooks sharply clockwise for a while, sending the
              // next photos down and back left (live screenshot n6); the hook relaxes into the ring
              const hook =
                (HOOK.turn / (HOOK.len * W)) *
                inOut(prog(fly, HOOK.from, BAND_AT)) *
                (1 - inOut(prog(fly, BAND_AT, HOOK.to)));
              const gap = lerp(BAND.gap * W, (2 * Math.PI * g.R) / N, e);
              const s = u * gap;
              const k0 = e / g.R;
              const h0 = lerp(bandH, 0, e);
              const sh = HOOK.at * W;
              let pt = along(s, k0, h0);
              if (hook > 0 && s > sh) {
                const a = along(sh, k0, h0);
                const sb = Math.min(s - sh, HOOK.len * W);
                const b = along(sb, k0 + hook, a.phi);
                const c = along(s - sh - sb, k0, b.phi);
                pt = { dx: a.dx + b.dx + c.dx, dy: a.dy + b.dy + c.dy, phi: c.phi - hook * sb }; // cards keep the band tilt through the bend (live n6: upright, not flipped)
              }
              const chain = {
                x: lerp(bandX, g.cx, e) + pt.dx, // anchor (chain slot 0): band middle -> ring top
                y: lerp(bandY, g.cy - g.R, e) + pt.dy,
                r: pt.phi,
                w: lerp(BAND.card * W, ringPose.w, e),
              };
              pose = fly < BAND_AT ? mix(vee(u), chain, inOut(prog(fly, V_HOLD, BAND_AT))) : chain; // V (right arm swinging up) -> band
            } else pose = ringPose;
          }

          // the ring settles as it closes: briefly narrower and a little left (live n6.5; exact by n7)
          const closeAt = P_FLY + D_FLY;
          if (p > closeAt - RING_SETTLE.before && p < closeAt + RING_SETTLE.after) {
            const k =
              p < closeAt
                ? inOut(prog(p, closeAt - RING_SETTLE.before, closeAt))
                : 1 - inOut(prog(p, closeAt, closeAt + RING_SETTLE.after));
            const c = RING.cx * W;
            pose = { ...pose, x: c + (pose.x - c) * (1 - RING_SETTLE.squash * k) + RING_SETTLE.dx * W * k };
          }
          hidden = hidden || off(pose);
          gsap.set(el, {
            xPercent: -50,
            yPercent: -50,
            x: pose.x,
            y: pose.y,
            rotation: (pose.r * 180) / Math.PI,
            width: pose.w,
            height: pose.w * CARD_ASPECT,
            autoAlpha: hidden ? 0 : 1,
            zIndex: 10 + i,
          });
        });

        // ---- centre title: always at the ring centre ----
        const found = foundRef.current;
        if (found) {
          // plain page text: its centre is the ring's page path
          const half = found.offsetHeight / 2;
          const cy = (RING_CY0 + TEXT_DY) * H - pt * TICK_PX;
          gsap.set(found, { y: cy - half, autoAlpha: cy < -H || cy > 2 * H ? 0 : 1 });
        }

        // ---- stats: plain page text ----
        const y15 = STAT_TOP0 * H - pt * TICK_PX; // top of "15+"
        const c = (ACTIVE_LINE * H - y15) / (STAT_GAP * H); // continuous index at the active line
        statRefs.current.forEach((el, k) => {
          if (!el) return;
          const d = c - k;
          const dist = d < 0 ? -d : Math.max(0, d - (k === stats.length - 1 ? LAST_STAT_HOLD : 1));
          const lum = dist <= 0 ? 255 : dist < 0.04 ? lerp(255, 78, dist / 0.04) : Math.max(34, 78 - (dist - 0.04) * 30);
          const L = Math.round(lum);
          gsap.set(el, { y: y15 + k * STAT_GAP * H, color: `rgb(${L},${L},${L})` });
        });
      };

      let current = 0;
      const state = { p: 0 };
      const go = SMOOTHING > 0
        ? gsap.quickTo(state, "p", { duration: SMOOTHING, ease: "power3.out", onUpdate: () => render(state.p, current) })
        : null;

      ScrollTrigger.create({
        trigger: section,
        start: "top bottom",
        end: "bottom top",
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          current = (self.scroll() - self.start - window.innerHeight) / TICK_PX;
          if (go) {
            go(current);
            render(state.p, current); // text follows the scroll exactly, even between ticks
          } else render(current);
        },
        onRefresh: (self) => {
          current = (self.scroll() - self.start - window.innerHeight) / TICK_PX;
          state.p = current;
          render(current);
        },
      });

      render(-100);
      return () => ScrollTrigger.removeEventListener("refreshInit", setHeight);
    },
    { scope: sectionRef }
  );

  return (
    <section ref={sectionRef} className="relative mt-[22vh] w-full bg-black text-white select-none">
      <div ref={stageRef} className="sticky top-0 h-screen w-full overflow-hidden">
        {/* centre title: sits at the ring centre (template: "2011 Year of Foundation") */}
        <div
          ref={foundRef}
          className={`invisible absolute left-0 top-0 z-[5] w-full text-center ${sans.className}`}
        >
          <h3 className="text-[9.1vw] font-normal leading-[0.85] tracking-[-0.05em] text-white">
            Homes across
            <br />
            six cities
          </h3>
          <div className="mx-auto mt-[3.6vw] flex w-[41.2vw] justify-between gap-[5vw] text-center text-[0.72vw] leading-[1.3] text-zinc-500">
            <p className="w-1/2">
              Every listing shows real photos, clear prices and live viewing times, free to browse.
            </p>
            <p className="w-1/2">
              Viewings, offers and the M-Pesa viewing fee handled in one place, with the agent.
            </p>
          </div>
        </div>

        {/* STATS */}
        {stats.map((s, k) => (
          <div
            key={s.n}
            ref={(el) => {
              statRefs.current[k] = el;
            }}
            className="absolute top-0 z-[5]"
            style={{ left: `${STAT_X * 100}vw` }}
          >
            <div className={`${sans.className} text-[9.1vw] font-normal leading-[0.7] tracking-[-0.045em]`}>
              {s.n}
            </div>
            <div
              className={`${serif.className} mt-[1.5vw] text-[6.15vw] leading-[0.9] tracking-[-0.02em]`}
              style={{ fontWeight: 391 }}
            >
              <span className="block pl-[6.9vw]">{s.a}</span>
              <span className="block">{s.b}</span>
            </div>
          </div>
        ))}

        {/* PHOTOS */}
        {photos.map((src, i) => (
          <div
            key={i}
            ref={(el) => {
              photoRefs.current[i] = el;
            }}
            className="invisible absolute left-0 top-0 z-[10] overflow-hidden bg-zinc-900 will-change-transform"
          >
            <img src={src} alt="" loading="eager" decoding="async" className="h-full w-full object-cover" draggable={false} />
          </div>
        ))}
      </div>

      {/* HEADING: plain page text, scrolls 1:1 with the page */}
      <div
        className={`pointer-events-none absolute left-[1.5vw] z-[40] ${serif.className}`}
        style={{ top: `${HEAD_TOP * 100}vh` }}
      >
        <span className="absolute left-0 top-[0.4vw] text-[0.85vw] leading-[1.15] text-zinc-300">
          People &amp;
          <br />
          Places
        </span>
        <h2
          style={{ fontWeight: 391 }}
          className="text-[6.6vw] leading-[0.9] tracking-[-0.03em] text-white antialiased"
        >
          <span className="block pl-[6.6vw]">A platform shaped by</span>
          <span className="block">clarity, trust, and a</span>
          <span className="block">shared search for the</span>
          <span className="block">right home.</span>
        </h2>
      </div>
    </section>
  );
}