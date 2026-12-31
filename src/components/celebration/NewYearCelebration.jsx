import { useEffect, useRef } from "react";
import { useNewYear } from "../../context/NewYearContext.js";
import { SITE, assetUrl } from "../../config/site.js";
import { useBodyScrollLock } from "../../hooks/useBodyScrollLock.js";
import { useEscapeKey } from "../../hooks/useEscapeKey.js";
import { countdownSeconds, timerParts, formatCountdownLong } from "../../lib/newYear.js";

const COLORS = ["#F1B36A", "#E4830E", "#FBF8EE", "#C3AC8E", "#8CC298", "#F4CFA4"];

function Fireworks() {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return undefined;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;
    let raf = 0;
    let particles = [];
    let lastBurst = 0;
    let width = 0;
    let height = 0;
    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);
    const burst = (x, y) => {
      const count = 38 + Math.floor(Math.random() * 22);
      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.25;
        const speed = 1.1 + Math.random() * 4.4;
        particles.push({
          x, y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.1,
          life: 1,
          decay: 0.011 + Math.random() * 0.015,
          size: 1.3 + Math.random() * 2.1,
          color: COLORS[Math.floor(Math.random() * COLORS.length)],
        });
      }
    };
    const frame = (time) => {
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = "rgba(0,0,0,0.16)";
      ctx.fillRect(0, 0, width, height);
      ctx.globalCompositeOperation = "lighter";
      if (time - lastBurst > 520) {
        lastBurst = time;
        burst(width * (0.16 + Math.random() * 0.68), height * (0.14 + Math.random() * 0.42));
      }
      particles = particles.filter((p) => p.life > 0 && p.y < height + 40);
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.035;
        p.vx *= 0.992;
        p.life -= p.decay;
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);
  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />;
}

const GLOW_FINAL = "pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_50%_45%,rgba(228,131,14,0.2),transparent_70%),radial-gradient(40%_40%_at_15%_85%,rgba(40,99,52,0.35),transparent_70%)]";
const GLOW_CELEBRATE = "pointer-events-none absolute inset-0 bg-[radial-gradient(70%_60%_at_50%_40%,rgba(228,131,14,0.22),transparent_70%),radial-gradient(45%_45%_at_15%_90%,rgba(40,99,52,0.45),transparent_70%)]";

function Brand({ size = "h-14 w-14" }) {
  return (
    <>
      <img src={assetUrl(SITE.logoPath)} alt="" className={`${size} rounded-full border border-oat-100/20 bg-oat-100 object-cover`} />
      <p className="mt-3 font-display text-sm font-extrabold uppercase tracking-[0.2em] text-oat-100">Jay&apos;s Bistro</p>
    </>
  );
}

/** Central live timer → last-10-seconds countdown → fireworks + Happy New Year message. */
export default function NewYearCelebration() {
  const ny = useNewYear();
  const timer = ny?.phase === "timer";
  const final = ny?.phase === "final";
  const celebrate = ny?.phase === "celebrate" && !ny.dismissed;
  const visible = Boolean(timer || final || celebrate);
  const panelRef = useRef(null);
  useBodyScrollLock(visible);
  useEscapeKey(celebrate || timer, () => ny?.dismissCelebration?.());
  useEffect(() => {
    if (celebrate) panelRef.current?.focus();
  }, [celebrate]);

  if (!ny || !visible) return null;

  if (timer) {
    const { days, hours, minutes, seconds } = timerParts(ny.msLeft);
    const cells = [[days, "Days"], [hours, "Hours"], [minutes, "Mins"], [seconds, "Secs"]];
    return (
      <div
        className="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-espresso-950/95 px-6 text-center text-oat-50 backdrop-blur-md"
        role="timer"
        aria-label={`${formatCountdownLong(ny.msLeft)} to New Year ${ny.year}`}
        data-newyear-phase="timer"
      >
        <div aria-hidden="true" className={GLOW_FINAL} />
        <div className="relative flex flex-col items-center">
          <Brand />
          <p className="mt-1 text-xs font-bold uppercase tracking-[0.2em] text-ember-400">New Year {ny.year}</p>
          <button
            type="button"
            onClick={() => ny.skipToCelebration?.()}
            aria-label="Show the Happy New Year celebration"
            className="mt-6 grid grid-cols-4 gap-2 rounded-3xl px-1 focus-visible:outline-offset-8"
          >
            {cells.map(([value, label]) => (
              <span key={label} className="flex flex-col items-center rounded-2xl bg-white/5 px-2.5 py-3 ring-1 ring-white/10 sm:px-4">
                <span className="font-display text-4xl font-extrabold leading-none tabular-nums text-oat-50 sm:text-6xl">{String(value).padStart(2, "0")}</span>
                <span className="mt-1.5 text-[11px] font-bold uppercase tracking-widest text-espresso-300">{label}</span>
              </span>
            ))}
          </button>
        </div>
      </div>
    );
  }

  if (final) {
    const seconds = countdownSeconds(ny.msLeft);
    return (
      <div
        className="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-espresso-950/95 px-6 text-center text-oat-50 backdrop-blur-md"
        role="timer"
        aria-live="assertive"
        aria-label={`${seconds} seconds to New Year ${ny.year}`}
        data-newyear-phase="final"
      >
        <div aria-hidden="true" className={GLOW_FINAL} />
        <div className="relative flex flex-col items-center">
          <Brand />
          <p className="mt-1 text-sm font-bold uppercase tracking-[0.2em] text-ember-400">New Year {ny.year}</p>
          <button
            type="button"
            onClick={() => ny.skipToCelebration?.()}
            aria-label="Skip to the Happy New Year celebration"
            className="mt-1 rounded-3xl px-3 focus-visible:outline-offset-8"
          >
            <span key={seconds} className="block animate-countdown-pop font-display text-[9rem] font-extrabold leading-none tabular-nums text-oat-50 sm:text-[12rem]">
              {seconds}
            </span>
          </button>
          <p className="mt-4 max-w-xs text-sm text-espresso-200">Get ready — something fresh is about to begin.</p>
        </div>
      </div>
    );
  }

  const dismiss = () => ny.dismissCelebration?.();
  return (
    <div
      ref={panelRef}
      tabIndex={-1}
      onClick={dismiss}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          dismiss();
        }
      }}
      className="fixed inset-0 z-[100] flex cursor-pointer select-none items-center justify-center overflow-hidden bg-espresso-950 px-6 text-center text-oat-50 focus:outline-none"
      role="dialog"
      aria-modal="true"
      aria-label={`Happy New Year ${ny.year}. Click anywhere to continue.`}
      data-newyear-phase="celebrate"
    >
      <div aria-hidden="true" className={GLOW_CELEBRATE} />
      <Fireworks />
      <div className="relative flex animate-celebrate-in flex-col items-center">
        <img src={assetUrl(SITE.logoPath)} alt="" className="h-16 w-16 rounded-full border border-oat-100/25 bg-oat-100 object-cover" />
        <p className="mt-6 font-display text-5xl font-extrabold tracking-tight text-oat-50 sm:text-7xl">Happy New Year!</p>
        <p className="mt-2 font-display text-2xl font-bold text-ember-400 sm:text-3xl">{ny.year} is here.</p>
        <p className="mt-4 max-w-sm text-sm leading-relaxed text-espresso-200">
          Warm tea, fresh food and good company — from everyone at Jay&apos;s Bistro, Makurdi. We open at 8 AM.
        </p>
      </div>
    </div>
  );
}