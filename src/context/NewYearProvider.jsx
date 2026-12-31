import { useEffect, useMemo, useState } from "react";
import { NewYearContext } from "./NewYearContext.js";
import NewYearCelebration from "../components/celebration/NewYearCelebration.jsx";
import { parseCountdownOverride, countdownState } from "../lib/newYear.js";

const nextTickMs = (state) => {
  if (state.phase === "final") return 100;
  if (state.phase === "celebrate") return 1_000;
  if (state.phase === "done") return null;
  return state.msLeft <= 60_000 ? 250 : 30_000;
};

/** One ticking New Year clock shared by the header pill and the central countdown overlay. */
export default function NewYearProvider({ children }) {
  const [startedAt] = useState(() => Date.now());
  const [override] = useState(() => (typeof window !== "undefined" ? parseCountdownOverride(window.location.search) : null));
  const [now, setNow] = useState(() => Date.now());
  const [dismissedYear, setDismissedYear] = useState(null);

  useEffect(() => {
    let timer;
    const state = countdownState({ override, startedAt, now: Date.now() });
    const delay = nextTickMs(state);
    if (delay == null) return undefined;
    timer = setTimeout(() => setNow(Date.now()), delay);
    return () => clearTimeout(timer);
  }, [now, override, startedAt]);

  const state = useMemo(() => countdownState({ override, startedAt, now }), [override, startedAt, now]);
  const value = useMemo(
    () => ({
      ...state,
      dismissed: dismissedYear === state.year,
      dismissCelebration: () => setDismissedYear(state.year),
    }),
    [state, dismissedYear],
  );

  return (
    <NewYearContext.Provider value={value}>
      {children}
      <NewYearCelebration />
    </NewYearContext.Provider>
  );
}
