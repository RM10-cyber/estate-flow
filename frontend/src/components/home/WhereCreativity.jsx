import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(ScrollTrigger);

/* "Where creativity" wheel, copied from the template (components/WhereCreativityAnimation.tsx),
   Next.js -> React. Pinned for one screen; an 8-spoke compass turns with the scroll and its spokes
   bend with scroll speed; past 40% the statement swaps and the section turns black. */
export default function WhereCreativityAnimation() {
  const containerRef = useRef(null);
  const compassRef = useRef(null);
  const words1Ref = useRef([]);
  const words2Ref = useRef([]);
  const pathsRef = useRef([]);
  const numbersRef = useRef([]);
  const isSwappedRef = useRef(false);

  // 8 radial spokes
  const spokes = Array.from({ length: 8 }, (_, i) => ({
    number: `0${i + 1}`,
    angle: i * 45,
  }));

  // EstateFlow copy (template: "Creativity & Fine / Tuning")
  const text1Words = ["Browse Freely &", "Book with Confidence"];
  const text2Words = ["Simplicity & Clarity", "of Approach"];

  useGSAP(
    () => {
      // Set initial positions cleanly via GSAP
      gsap.set(words1Ref.current.filter(Boolean), { yPercent: 0 });
      gsap.set(words2Ref.current.filter(Boolean), { yPercent: 105 });

      // ---- Scroll-velocity bend for the spokes ----
      const SENSITIVITY = 1.2;
      const SMOOTHING = 0.12;
      const MAX_BEND = 60;
      const WEIGHT_TOP = 1;
      const WEIGHT_BOTTOM = 0.2;

      const clamp = gsap.utils.clamp(-MAX_BEND, MAX_BEND);
      let lastY = window.scrollY;
      let bend = 0;

      const tick = () => {
        const y = window.scrollY;
        const target = clamp((y - lastY) * SENSITIVITY);
        lastY = y;
        bend += (target - bend) * SMOOTHING;
        const b = Math.abs(bend) < 0.01 ? 0 : bend;
        
        const rot = Number(gsap.getProperty(compassRef.current, "rotation")) || 0;
        pathsRef.current.forEach((p, i) => {
          if (!p) return;
          const theta = ((spokes[i].angle + rot) * Math.PI) / 180;
          const up = -Math.sin(theta);
          const w = WEIGHT_BOTTOM + (WEIGHT_TOP - WEIGHT_BOTTOM) * ((up + 1) / 2);
          p.setAttribute("d", `M0 0.5 Q50 ${0.5 + b * w} 100 0.5`);
        });
      };
      gsap.ticker.add(tick);

      // Spoke color is driven by a CSS variable on the compass
      const setSpokeColor = (c) =>
        compassRef.current?.style.setProperty("--spoke", c);

      // 1. Continuous smooth background rotation connected to scroll scrub (Extended into next section)
      gsap.to(compassRef.current, {
        rotate: 240,
        ease: "none",
        scrollTrigger: {
          trigger: containerRef.current,
          start: "top bottom",
          end: "bottom+=100% top", // Keeps spinning into the next component
          scrub: 1.5,
        },
      });

      // Animate to Statement 2 (black theme, white lines/numbers)
      const animateToNext = () => {
        if (isSwappedRef.current) return;
        isSwappedRef.current = true;

        const tl = gsap.timeline();

        tl.to(words1Ref.current.filter(Boolean), {
          yPercent: -105,
          duration: 0.85,
          stagger: 0.12,
          ease: "power2.inOut",
        });

        tl.to(containerRef.current, { backgroundColor: "#000000", duration: 0.01 }, 0.35)
          .to(numbersRef.current.filter(Boolean), { color: "#a1a1aa", duration: 0.01 }, 0.35)
          .call(() => setSpokeColor("#ffffff"), [], 0.35);

        tl.to(
          words2Ref.current.filter(Boolean),
          {
            yPercent: 0,
            duration: 0.85,
            stagger: 0.12,
            ease: "power2.out",
          },
          0.37
        );
      };

      // Animate back to Statement 1 (white theme, dark lines/numbers)
      const animateToPrev = () => {
        if (!isSwappedRef.current) return;
        isSwappedRef.current = false;

        const tl = gsap.timeline();

        tl.to(words2Ref.current.filter(Boolean), {
          yPercent: 105,
          duration: 0.85,
          stagger: 0.12,
          ease: "power2.inOut",
        });

        tl.to(containerRef.current, { backgroundColor: "#ffffff", duration: 0.01 }, 0.35)
          .to(numbersRef.current.filter(Boolean), { color: "#18181b", duration: 0.01 }, 0.35)
          .call(() => setSpokeColor("#000000"), [], 0.35);

        tl.to(
          words1Ref.current.filter(Boolean),
          {
            yPercent: 0,
            duration: 0.85,
            stagger: 0.12,
            ease: "power2.out",
          },
          0.37
        );
      };

      // 2. ScrollTrigger pin & snap point threshold
      ScrollTrigger.create({
        trigger: containerRef.current,
        start: "top top",
        end: "+=100%",
        pin: true,
        onUpdate: (self) => {
          if (self.progress > 0.4 && !isSwappedRef.current) {
            animateToNext();
          } else if (self.progress <= 0.4 && isSwappedRef.current) {
            animateToPrev();
          }
        },
      });

      return () => {
        gsap.ticker.remove(tick);
      };
    },
    { scope: containerRef }
  );

  return (
    <section
      ref={containerRef}
      className="relative h-screen w-full bg-white text-black flex items-center justify-center overflow-hidden transition-colors duration-300 font-sans"
    >
      {/* 8-SPOKE RADIAL COMPASS DIAL */}
      <div
        ref={compassRef}
        style={{ "--spoke": "#000000" }}
        className="absolute w-[430px] h-[430px] md:w-[572px] md:h-[572px] pointer-events-none flex items-center justify-center opacity-95 z-0"
      >
        {spokes.map((spoke, idx) => (
          <div
            key={idx}
            className="absolute w-full h-full flex items-center justify-center"
            style={{ transform: `rotate(${spoke.angle}deg)` }}
          >
            {/* Spoke container starting from the center outward */}
            <div className="absolute left-1/2 w-1/2 h-[1px] flex items-center justify-end">
              <svg
                viewBox="0 0 100 1"
                preserveAspectRatio="none"
                className="w-full h-[1px] overflow-visible"
              >
                <defs>
                  <linearGradient
                    id={`spoke-grad-${idx}`}
                    gradientUnits="userSpaceOnUse"
                    x1="0"
                    y1="0"
                    x2="100"
                    y2="0"
                  >
                    <stop offset="0" style={{ stopColor: "var(--spoke)" }} stopOpacity="0" />
                    <stop offset="0.78" style={{ stopColor: "var(--spoke)" }} stopOpacity="0.15" />
                    <stop offset="0.95" style={{ stopColor: "var(--spoke)" }} stopOpacity="0.45" />
                    <stop offset="1" style={{ stopColor: "var(--spoke)" }} stopOpacity="0.3" />
                  </linearGradient>
                </defs>
                <path
                  ref={(el) => {
                    pathsRef.current[idx] = el;
                  }}
                  d="M0 0.5 Q50 0.5 100 0.5"
                  fill="none"
                  stroke={`url(#spoke-grad-${idx})`}
                  strokeWidth="1"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
            </div>

            {/* Outer number label placed past the line tip */}
            <div className="absolute right-0 translate-x-3 flex items-center">
              <span
                ref={(el) => {
                  numbersRef.current[idx] = el;
                }}
                className="text-[11px] font-mono text-zinc-900 tracking-tighter select-none font-medium"
                style={{ transform: `rotate(-${spoke.angle}deg)` }}
              >
                {spoke.number}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Main Header Container stacked vertically - Adjusted typography for sleek look */}
      <h2 className="relative z-10 grid place-items-center text-3xl md:text-5xl font-normal tracking-tight max-w-4xl px-6 leading-[1.1] text-center">
        {/* STATEMENT 1 */}
        <span className="col-start-1 row-start-1 block overflow-hidden py-1">
          <span className="block text-zinc-950">
            <span className="flex flex-col items-center gap-y-1">
              {text1Words.map((line, i) => (
                <span key={i} className="inline-block overflow-hidden py-0.5">
                  <span
                    ref={(el) => {
                      words1Ref.current[i] = el;
                    }}
                    className="inline-block will-change-transform"
                  >
                    {line}
                  </span>
                </span>
              ))}
            </span>
          </span>
        </span>

        {/* STATEMENT 2 */}
        <span className="col-start-1 row-start-1 block overflow-hidden py-1">
          <span className="block text-zinc-100">
            <span className="flex flex-col items-center gap-y-1">
              {text2Words.map((line, i) => (
                <span key={i} className="inline-block overflow-hidden py-0.5">
                  <span
                    ref={(el) => {
                      words2Ref.current[i] = el;
                    }}
                    className="inline-block will-change-transform"
                  >
                    {line}
                  </span>
                </span>
              ))}
            </span>
          </span>
        </span>
      </h2>
    </section>
  );
}