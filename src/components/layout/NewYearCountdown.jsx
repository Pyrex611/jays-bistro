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
    <div
      role="timer"
      aria-label={`New Year ${ny.year} in ${long}`}
      title={`New Year ${ny.year} · ${long}`}
      className="flex min-h-9 flex-shrink-0 items-center gap-1.5 rounded-full bg-espresso-800 px-2.5 text-xs font-bold tabular-nums text-oat-100 ring-1 ring-espresso-600"
    >
      <Sparkles size={13} className="flex-shrink-0 text-ember-400" aria-hidden="true" />
      <span>NY</span>
      <span>{short}</span>
    </div>
  );
}
