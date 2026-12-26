import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { SITE, assetUrl } from "../../config/site.js";
import { nextIntroStage } from "../../lib/menuIntro.js";
import { useBodyScrollLock } from "../../hooks/useBodyScrollLock.js";
import { useEscapeKey } from "../../hooks/useEscapeKey.js";
import { useFocusTrap } from "../../hooks/useFocusTrap.js";

const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * Two-tap menu welcome overlay (opened by the QR link /menu?welcome=1).
 * The menu stays mounted underneath for SEO; finishing strips ?welcome=1 so refresh doesn't replay it.
 */
export default function MenuIntro({ onFinish }) {
  const [stage, setStage] = useState(0);
  const rootRef = useRef(null);
  const timerRef = useRef(null);

  useBodyScrollLock(true);
  useFocusTrap(true, rootRef);

  const leave = useCallback(() => {
    setStage(2);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => onFinish?.(), prefersReducedMotion() ? 80 : 460);
  }, [onFinish]);

  useEscapeKey(true, leave);
  useEffect(() => () => clearTimeout(timerRef.current), []);

  const advance = () => {
    const next = nextIntroStage(stage);
    if (next === 2) leave();
    else setStage(next);
  };

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label={`Welcome to ${SITE.name}`}
      className={`fixed inset-0 z-[70] overflow-hidden bg-cream-100 transition-opacity duration-500 ease-out ${stage === 2 ? "pointer-events-none opacity-0" : "opacity-100"}`}
    >
      <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-sage-200/80 blur-2xl" aria-hidden="true" />
      <div className="pointer-events-none absolute -bottom-28 -right-24 h-80 w-80 rounded-full bg-apricot-200/90 blur-2xl" aria-hidden="true" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-cream-50/80 to-transparent" aria-hidden="true" />

      <button
        type="button"
        onClick={advance}
        aria-label={stage === 0 ? "Reveal the welcome message" : "View the menu"}
        className="absolute inset-0 z-10 h-full w-full cursor-pointer focus-visible:outline-offset-[-8px]"
      />

      <div className="pointer-events-none relative z-20 flex min-h-svh items-center justify-center px-6">
        <div className="relative w-full max-w-sm">
          <div
            className={`flex flex-col items-center text-center transition-all duration-500 ease-out ${stage === 0 ? "scale-100 opacity-100 blur-0" : "scale-95 opacity-0 blur-[6px]"}`}
            aria-hidden={stage !== 0}
          >
            <p className="text-[10px] font-bold uppercase tracking-[0.34em] text-sun-700">Welcome</p>
            <img
              src={assetUrl(SITE.logoPath)}
              alt={`${SITE.name} logo`}
              width="112"
              height="112"
              className="mt-5 h-28 w-28 rounded-full border border-cream-300 bg-cream-50 object-cover shadow-frame"
            />
            <p className="mt-5 font-display text-4xl font-extrabold tracking-tight text-leaf-800">{SITE.name}</p>
            <p className="mt-6 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.22em] text-leaf-700">
              Tap to begin <ChevronDown size={14} className="animate-bounce" />
            </p>
          </div>

          <div
            className={`absolute inset-0 flex flex-col items-center justify-center text-center transition-all duration-500 ease-out ${stage === 1 ? "translate-y-0 opacity-100 blur-0" : `translate-y-5 opacity-0 blur-[6px] ${stage === 0 ? "-z-10" : ""}`}`}
            aria-hidden={stage !== 1}
          >
            <p className="text-[10px] font-bold uppercase tracking-[0.34em] text-sun-700">{SITE.locationLabel}</p>
            <h2 className="mt-3 font-display text-3xl font-extrabold leading-tight tracking-tight text-leaf-800">
              {SITE.tagline}
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-ink-600">
              Pull up a seat. Fresh Nigerian classics, grills and Arabian tea — made to order, ready for pickup or delivered to your door.
            </p>
            <p className="mt-8 inline-flex items-center gap-1.5 rounded-full bg-leaf-700 px-5 py-3 text-xs font-bold uppercase tracking-[0.18em] text-white shadow-card">
              Tap to view the menu <ChevronDown size={14} />
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
