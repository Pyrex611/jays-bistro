import { describe, expect, it } from "vitest";
import { TIERS, tierForSpend, tierProgress } from "../lib/tiers.js";

describe("loyalty tiers", () => {
  it("has 10 levels anchored so ₦250,000 spent is Level 3 with the personal jug perk", () => {
    expect(TIERS).toHaveLength(10);
    expect(TIERS.map((t) => t.level)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(tierForSpend(250_000).level).toBe(3);
    expect(TIERS.find((t) => t.level === 3).perks.join(" ").toLowerCase()).toContain("personal jug");
  });

  it("handles boundaries, negative and huge spend", () => {
    expect(tierForSpend(0).level).toBe(1);
    expect(tierForSpend(99_999).level).toBe(1);
    expect(tierForSpend(100_000).level).toBe(2);
    expect(tierForSpend(249_999).level).toBe(2);
    expect(tierForSpend(5_000_000).level).toBe(10);
    expect(tierForSpend(99_000_000).level).toBe(10);
    expect(tierForSpend(-5).level).toBe(1);
    expect(tierForSpend("not a number").level).toBe(1);
  });

  it("reports progress toward the next level", () => {
    const halfway = tierProgress(175_000); // between Level 2 (100k) and Level 3 (250k)
    expect(halfway.tier.level).toBe(2);
    expect(halfway.next.level).toBe(3);
    expect(halfway.remaining).toBe(75_000);
    expect(halfway.percent).toBe(50);
    expect(tierProgress(6_000_000)).toMatchObject({ percent: 100, next: null, remaining: 0 });
  });
});
