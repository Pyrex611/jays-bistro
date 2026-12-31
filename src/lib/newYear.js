/**
 * New Year countdown rules in Africa/Lagos time (UTC+1, no DST).
 * Pure helpers so the header pill, overlay, tests and the ?ny= test hooks agree.
 */
export const LAGOS_OFFSET_MS = 60 * 60 * 1000;
export const FINAL_COUNTDOWN_MS = 10_000;
export const CELEBRATION_MS = 45_000;
export const SEASON_WINDOW_MS = 45 * 24 * 60 * 60 * 1000;

/** 00:00 on 1 January in Lagos, expressed as a UTC timestamp. */
export const newYearTargetMs = (year) => Date.UTC(year, 0, 1) - LAGOS_OFFSET_MS;

/** Next New Year (or the one that just started, during its celebration window). */
export function newYearTimeline(nowMs = Date.now()) {
  const now = Number.isFinite(nowMs) ? nowMs : Date.now();
  const utcYear = new Date(now).getUTCFullYear();
  const candidates = [utcYear - 1, utcYear, utcYear + 1, utcYear + 2].map((year) => ({ year, ms: newYearTargetMs(year) }));
  const past = candidates.filter((c) => c.ms <= now).sort((a, b) => b.ms - a.ms)[0];
  if (past && now - past.ms < CELEBRATION_MS) return { targetMs: past.ms, year: past.year, msLeft: 0, phase: "celebrate" };
  const next = candidates.filter((c) => c.ms > now).sort((a, b) => a.ms - b.ms)[0];
  const msLeft = Math.max(0, next.ms - now);
  return {
    targetMs: next.ms,
    year: next.year,
    msLeft,
    phase: msLeft <= FINAL_COUNTDOWN_MS ? "final" : "countdown",
  };
}

/** Test hooks: ?ny=15 counts down 15s to New Year; ?ny=celebrate jumps to the celebration. */
export function parseCountdownOverride(search = "") {
  let value;
  try {
    value = new URLSearchParams(search).get("ny");
  } catch {
    return null;
  }
  if (!value) return null;
  if (/^(celebrate|happy|done)$/i.test(value)) return { mode: "celebrate" };
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0 && seconds <= 86_400) return { mode: "seconds", seconds };
  return null;
}

export function countdownState({ override = null, startedAt = Date.now(), now = Date.now() } = {}) {
  if (override?.mode === "celebrate") {
    const base = newYearTimeline(startedAt);
    return { phase: "celebrate", msLeft: 0, year: base.year, targetMs: startedAt, active: true, testOverride: true };
  }
  if (override?.mode === "seconds") {
    const base = newYearTimeline(startedAt);
    const targetMs = startedAt + override.seconds * 1000;
    const msLeft = Math.max(0, targetMs - now);
    if (now >= targetMs + CELEBRATION_MS) return { phase: "done", msLeft: 0, year: base.year, targetMs, active: false, testOverride: true };
    const phase = now >= targetMs ? "celebrate" : msLeft <= FINAL_COUNTDOWN_MS ? "final" : "countdown";
    return { phase, msLeft, year: base.year, targetMs, active: true, testOverride: true };
  }
  const timeline = newYearTimeline(now);
  return { ...timeline, active: timeline.phase !== "countdown" || timeline.msLeft <= SEASON_WINDOW_MS, testOverride: false };
}

/**
 * Interactive preview state (for testing): clicking the header pill starts a 10s final countdown;
 * clicking the timer number jumps straight to the celebration. Returns the real state once the preview ends.
 */
export function previewState(preview, realState, now = Date.now()) {
  if (!preview) return realState;
  if (preview.kind === "final") {
    const msLeft = preview.endsAt - now;
    if (msLeft > 0) return { phase: "final", msLeft, year: preview.year, targetMs: preview.endsAt, active: true, testOverride: true, isPreview: true };
    if (now < preview.endsAt + CELEBRATION_MS) return { phase: "celebrate", msLeft: 0, year: preview.year, targetMs: preview.endsAt, active: true, testOverride: true, isPreview: true };
    return { ...realState, isPreview: false };
  }
  if (preview.kind === "celebrate") {
    if (now < preview.endsAt) return { phase: "celebrate", msLeft: 0, year: preview.year, targetMs: preview.startedAt, active: true, testOverride: true, isPreview: true };
    return { ...realState, isPreview: false };
  }
  return realState;
}

const parts = (msLeft) => {
  const total = Math.max(0, Math.ceil(msLeft / 1000));
  return { days: Math.floor(total / 86_400), hours: Math.floor((total % 86_400) / 3_600), minutes: Math.floor((total % 3_600) / 60), seconds: total % 60 };
};

/** Compact pill text: "12d 14h", "4h 12m" or "08:42". */
export function formatCountdown(msLeft = 0) {
  const { days, hours, minutes, seconds } = parts(msLeft);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

/** Full spoken/expanded label: "12 days 14 hours 3 minutes". */
export function formatCountdownLong(msLeft = 0) {
  const { days, hours, minutes, seconds } = parts(msLeft);
  const out = [];
  if (days) out.push(`${days} day${days === 1 ? "" : "s"}`);
  if (hours) out.push(`${hours} hour${hours === 1 ? "" : "s"}`);
  if (minutes) out.push(`${minutes} minute${minutes === 1 ? "" : "s"}`);
  if (!days && !hours) out.push(`${seconds} second${seconds === 1 ? "" : "s"}`);
  return out.join(" ");
}

/** Whole seconds shown on the central overlay (10 → 1). */
export const countdownSeconds = (msLeft) => Math.max(0, Math.min(10, Math.ceil(msLeft / 1000)));
