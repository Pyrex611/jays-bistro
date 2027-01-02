import { Sparkles } from "lucide-react";
import { useNewYear } from "../../context/NewYearContext.js";
import { formatCountdown, formatCountdownLong } from "../../lib/newYear.js";

/** Compact countdown pill in the header; appears in the 45 days before New Year (or when testing via ?ny=). */
export default function NewYearCountdown() {
  const ny = useNewYear();
  if (!ny || ny.phase !== "countdown" || !ny.active) return null;
  const short = formatCountdown(ny.msLeft);
  const long = formatCountdownLong(ny.msLeft);
  return (
    <button
      type="button"
      onClick={ny.openTimer}
      aria-label={`New Year ${ny.year} in ${long}. Open the countdown timer.`}
      title={`New Year ${ny.year} · ${long} · click to open the countdown timer`}
      className="press flex min-h-11 flex-shrink-0 items-center gap-1 rounded-full bg-oat-100 px-2 text-xs font-bold tabular-nums text-leaf-800 ring-1 ring-oat-300 transition hover:bg-oat-200 dark:bg-espresso-800 dark:text-oat-100 dark:ring-espresso-600 dark:hover:bg-espresso-700"
    >
      <Sparkles size={13} className="flex-shrink-0 text-ember-700 dark:text-ember-400" aria-hidden="true" />
      <span>NY</span>
      <span>{short}</span>
    </button>
  );
}
