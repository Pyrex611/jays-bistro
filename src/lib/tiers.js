/**
 * Loyalty ladder (planned): lifetime spend in naira unlocks levels 1–10.
 * Anchored so ₦250,000 spent is Level 3 (personal jug perk); thresholds are cumulative and tuned here in one place.
 */
export const TIERS = [
  { level: 1, name: "Regular", threshold: 0, perks: ["Saved details and favorites", "Member-only offers"] },
  { level: 2, name: "Insider", threshold: 100_000, perks: ["Free delivery on orders from ₦10,000"] },
  { level: 3, name: "Jug Club", threshold: 250_000, perks: ["Personal jug: a personalised Jay's jug with free tea refills"] },
  { level: 4, name: "Priority", threshold: 500_000, perks: ["Priority kitchen queue at peak hours"] },
  { level: 5, name: "VIP", threshold: 800_000, perks: ["5% off every order"] },
  { level: 6, name: "Birthday Club", threshold: 1_200_000, perks: ["Free meal on your birthday"] },
  { level: 7, name: "Gold", threshold: 1_750_000, perks: ["8% off every order", "Complimentary side on orders from ₦15,000"] },
  { level: 8, name: "Chef's Circle", threshold: 2_500_000, perks: ["Off-menu requests", "First taste of new dishes"] },
  { level: 9, name: "Patron", threshold: 3_500_000, perks: ["10% off every order", "Weekend table reservation"] },
  { level: 10, name: "Black Card", threshold: 5_000_000, perks: ["12% off every order", "Free delivery always", "Private tasting for you and 5 guests"] },
];

const cleanSpend = (spend) => Math.max(0, Number(spend) || 0);

export function tierForSpend(spend) {
  const n = cleanSpend(spend);
  let tier = TIERS[0];
  for (const t of TIERS) if (n >= t.threshold) tier = t;
  return tier;
}

/** Current tier plus progress toward the next one (percent 0–100). */
export function tierProgress(spend) {
  const n = cleanSpend(spend);
  const tier = tierForSpend(n);
  const next = TIERS.find((t) => t.level === tier.level + 1) ?? null;
  if (!next) return { spend: n, tier, next: null, remaining: 0, percent: 100 };
  const span = next.threshold - tier.threshold;
  const into = Math.min(span, Math.max(0, n - tier.threshold));
  return { spend: n, tier, next, remaining: next.threshold - n, percent: Math.round((into / span) * 100) };
}
