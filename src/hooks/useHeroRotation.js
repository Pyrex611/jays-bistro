import { useCallback, useEffect, useRef, useState } from "react";
import { CAROUSEL_INTERVAL_MS } from "../config/site.js";
import { resolveImageSrcSet, resolveImageUrl } from "../lib/image.js";

const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

const BLUR_OUT_MS = 140;
const HOLD_MS = 60;
const BLUR_IN_MS = 200;

/** Blur timings: cached images swap almost instantly, uncached ones hold blurred until the photo decodes. */
export function heroTransition({ cached, reduced }) {
  if (reduced) return { blurOut: 0, hold: 0, blurIn: 0 };
  return cached
    ? { blurOut: BLUR_OUT_MS, hold: HOLD_MS, blurIn: BLUR_IN_MS }
    : { blurOut: BLUR_OUT_MS, hold: null, blurIn: BLUR_IN_MS };
}

const isImmediatelyReady = (url) => !url || /placeholder\.svg$/.test(url);

// Must match the hero <FoodImage sizes> so the preloaded candidate is the one the <img> picks.
export const HERO_IMAGE_SIZES = "(max-width: 448px) 36vw, 170px";

/**
 * Single-card hero rotator with preloading and a blur-out → swap → blur-in transition.
 * Autoplay pauses while the tab is hidden, after interaction, and for reduced-motion users.
 */
export function useHeroRotation(items) {
  const count = items.length;
  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState("shown");
  const indexRef = useRef(0);
  const lastInteractionRef = useRef(0);
  const mountedRef = useRef(true);
  const timersRef = useRef([]);
  const tokenRef = useRef(0);
  const loadedRef = useRef(new Set());
  const waitersRef = useRef(new Map());
  const touchXRef = useRef(null);

  const schedule = useCallback((fn, ms) => {
    const timer = setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== timer);
      if (mountedRef.current) fn();
    }, ms);
    timersRef.current.push(timer);
    return timer;
  }, []);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  }, []);

  const markInteraction = useCallback(() => {
    lastInteractionRef.current = Date.now();
  }, []);

  const preload = useCallback((item) => {
    const key = item?.image ?? "";
    const url = resolveImageUrl(key);
    if (isImmediatelyReady(url) || loadedRef.current.has(key)) return Promise.resolve(true);
    if (waitersRef.current.has(key)) return waitersRef.current.get(key);

    const promise = new Promise((resolve) => {
      let settled = false;
      const finish = (ok) => {
        if (settled) return;
        settled = true;
        if (ok) loadedRef.current.add(key);
        waitersRef.current.delete(key);
        resolve(ok);
      };
      const img = new Image();
      img.onload = () => (img.decode ? img.decode().then(() => finish(true), () => finish(true)) : finish(true));
      img.onerror = () => finish(false);
      img.sizes = HERO_IMAGE_SIZES;
      const srcSet = resolveImageSrcSet(key);
      if (srcSet) img.srcset = srcSet;
      img.src = url;
      if (img.complete && img.naturalWidth > 0) finish(true);
    });
    waitersRef.current.set(key, promise);
    return promise;
  }, []);

  const rotateTo = useCallback(
    (target, { user = false } = {}) => {
      if (count < 2) return;
      const nextIndex = ((target % count) + count) % count;
      if (user) markInteraction();
      if (nextIndex === indexRef.current) return;

      const token = ++tokenRef.current;
      clearTimers();
      const nextItem = itemsRef.current[nextIndex];
      const timing = heroTransition({
        cached: isImmediatelyReady(resolveImageUrl(nextItem?.image)) || loadedRef.current.has(nextItem?.image ?? ""),
        reduced: prefersReducedMotion(),
      });

      if (timing.blurOut === 0) {
        indexRef.current = nextIndex;
        setIndex(nextIndex);
        setPhase("shown");
        return;
      }

      setPhase("out");
      schedule(() => {
        if (token !== tokenRef.current) return;
        indexRef.current = nextIndex;
        setIndex(nextIndex);

        const reveal = () => {
          if (token !== tokenRef.current) return;
          setPhase("in");
          schedule(() => {
            if (token === tokenRef.current) setPhase("shown");
          }, timing.blurIn);
        };

        if (timing.hold !== null) {
          schedule(reveal, timing.hold);
        } else {
          setPhase("loading");
          preload(nextItem).then(() => {
            if (token === tokenRef.current) reveal();
          });
        }
      }, timing.blurOut);
    },
    [clearTimers, count, markInteraction, preload, schedule],
  );

  const onTouchStart = useCallback(
    (e) => {
      touchXRef.current = e.touches[0]?.clientX ?? null;
      markInteraction();
    },
    [markInteraction],
  );

  const onTouchEnd = useCallback(
    (e) => {
      if (touchXRef.current == null) return;
      const dx = (e.changedTouches[0]?.clientX ?? touchXRef.current) - touchXRef.current;
      touchXRef.current = null;
      if (Math.abs(dx) >= 40) rotateTo(indexRef.current + (dx < 0 ? 1 : -1), { user: true });
    },
    [rotateTo],
  );

  // Warm the current and next two photos so most rotations only need a short blur.
  useEffect(() => {
    if (count === 0) return;
    for (let step = 0; step < Math.min(count, 3); step += 1) preload(items[(index + step) % count]);
  }, [count, index, items, preload]);

  useEffect(() => {
    if (count < 2 || prefersReducedMotion()) return undefined;
    const timer = setInterval(() => {
      if (document.hidden) return;
      if (Date.now() - lastInteractionRef.current < CAROUSEL_INTERVAL_MS) return;
      rotateTo(indexRef.current + 1);
    }, CAROUSEL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [count, rotateTo]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      tokenRef.current += 1;
      clearTimers();
    };
  }, [clearTimers]);

  return {
    index: Math.min(index, Math.max(count - 1, 0)),
    phase,
    onTouchStart,
    onTouchEnd,
    markInteraction,
  };
}
