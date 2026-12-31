import { describe, expect, it } from "vitest";
import {
  newYearTargetMs, newYearTimeline, countdownState, parseCountdownOverride, previewState,
  formatCountdown, formatCountdownLong, countdownSeconds, timerParts, CELEBRATION_MS,
} from "../lib/newYear.js";

describe("New Year timeline in Lagos time", () => {
  it("targets 1 January 00:00 Africa/Lagos (23:00 UTC on 31 December)", () => {
    expect(new Date(newYearTargetMs(2027)).toISOString()).toBe("2026-12-31T23:00:00.000Z");
    const t = newYearTimeline(Date.parse("2026-12-31T12:00:00Z"));
    expect(t).toMatchObject({ year: 2027, phase: "countdown" });
    expect(t.msLeft).toBe(11 * 3600 * 1000);
  });

  it("enters the final 10-second phase and then celebrates after midnight", () => {
    const before = newYearTimeline(Date.parse("2026-12-31T22:59:51Z")); // 9s before
    expect(before).toMatchObject({ year: 2027, phase: "final" });
    expect(countdownSeconds(before.msLeft)).toBe(9);
    const after = newYearTimeline(Date.parse("2026-12-31T23:00:05Z")); // 5s after Lagos midnight
    expect(after).toMatchObject({ year: 2027, phase: "celebrate", msLeft: 0 });
    const later = newYearTimeline(Date.parse("2027-01-02T00:00:00Z"));
    expect(later).toMatchObject({ year: 2028, phase: "countdown" });
  });

  it("formats compact and spoken countdowns", () => {
    expect(formatCountdown(3 * 86_400_000 + 4 * 3_600_000)).toBe("3d 4h");
    expect(formatCountdown(2 * 3_600_000 + 5 * 60_000)).toBe("2h 5m");
    expect(formatCountdown(9_000)).toBe("00:09");
    expect(formatCountdownLong(3 * 86_400_000 + 4 * 3_600_000 + 20_000)).toBe("3 days 4 hours");
    expect(formatCountdownLong(9_000)).toBe("9 seconds");
    expect(timerParts(3 * 86_400_000 + 4 * 3_600_000 + 5 * 60_000 + 9_000)).toEqual({ days: 3, hours: 4, minutes: 5, seconds: 9 });
  });
});

describe("countdown test hooks (?ny=)", () => {
  it("parses seconds and celebrate overrides, rejecting junk", () => {
    expect(parseCountdownOverride("?ny=15")).toEqual({ mode: "seconds", seconds: 15 });
    expect(parseCountdownOverride("ny=celebrate")).toEqual({ mode: "celebrate" });
    expect(parseCountdownOverride("?ny=0")).toEqual({ mode: "seconds", seconds: 0 });
    expect(parseCountdownOverride("?ny=abc")).toBeNull();
    expect(parseCountdownOverride("")).toBeNull();
  });

  it("counts a synthetic 15s override through final → celebrate → done", () => {
    const startedAt = Date.parse("2026-12-31T20:00:00Z");
    const override = { mode: "seconds", seconds: 15 };
    expect(countdownState({ override, startedAt, now: startedAt })).toMatchObject({ phase: "countdown", year: 2027, testOverride: true });
    expect(countdownState({ override, startedAt, now: startedAt + 6_000 })).toMatchObject({ phase: "final" });
    expect(countdownState({ override, startedAt, now: startedAt + 16_000 })).toMatchObject({ phase: "celebrate" });
    expect(countdownState({ override, startedAt, now: startedAt + 70_000 })).toMatchObject({ phase: "done", active: false });
  });

  it("manual preview: pill opens the live timer, tapping it celebrates, then real state returns", () => {
    const t0 = Date.parse("2026-12-31T20:00:00Z");
    const real = { phase: "countdown", msLeft: 3 * 3600 * 1000, year: 2027, targetMs: t0 + 3 * 3600 * 1000, active: true };
    const preview = { kind: "timer", year: 2027, startedAt: t0 };
    expect(previewState(preview, real, t0 + 1000)).toMatchObject({ phase: "timer", msLeft: real.msLeft, year: 2027, isPreview: true });
    // once the real countdown reaches its final seconds, the timer preview yields to it
    const realFinal = { ...real, phase: "final", msLeft: 5000 };
    expect(previewState(preview, realFinal, t0 + 2000)).toMatchObject({ phase: "final", isPreview: false });

    const jumped = { kind: "celebrate", year: 2027, startedAt: t0 + 2000, endsAt: t0 + 2000 + CELEBRATION_MS };
    expect(previewState(jumped, real, t0 + 3000)).toMatchObject({ phase: "celebrate", isPreview: true });
    expect(previewState(jumped, real, t0 + 2000 + CELEBRATION_MS + 1)).toMatchObject({ phase: "countdown", isPreview: false });
  });

  it("celebrate override starts immediately in the celebration phase", () => {
    const startedAt = Date.parse("2026-12-31T20:00:00Z");
    expect(countdownState({ override: { mode: "celebrate" }, startedAt, now: startedAt })).toMatchObject({ phase: "celebrate", year: 2027, active: true });
  });
});
