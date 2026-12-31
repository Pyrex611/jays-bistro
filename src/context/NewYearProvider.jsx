import { useCallback, useEffect, useMemo, useState } from "react";
import { NewYearContext } from "./NewYearContext.js";
import NewYearCelebration from "../components/celebration/NewYearCelebration.jsx";
import { parseCountdownOverride, countdownState, previewState } from "../lib/newYear.js";

const nextTickMs = (state) => {
  if (state.phase === "final") return 100;
  if (state.phase === "timer") return 250;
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
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    const base = countdownState({ override, startedAt, now: Date.now() });
    const state = previewState(preview, base);
    const delay = nextTickMs(state);
    if (delay == null) return undefined;
    const timer = setTimeout(() => setNow(Date.now()), delay);
    return () => clearTimeout(timer);
  }, [now, override, startedAt, preview]);

  const state = useMemo(() => previewState(preview, countdownState({ override, startedAt, now })), [override, startedAt, now, preview]);

  const openTimer = useCallback(() => {
    const at = Date.now();
    const base = countdownState({ override, startedAt, now: at });
    setPreview({ kind: "timer", year: base.year, startedAt: at });
    setDismissedYear(null);
    setNow(at);
  }, [override, startedAt]);


  // Closing the preview timer must not mark the year dismissed, or the real midnight celebration would be skipped.
  const closeTimer = useCallback(() => setPreview(null), []);

  const dismissCelebration = useCallback(() => {
    setPreview(null);
    setDismissedYear(state.year);
  }, [state.year]);

  const value = useMemo(
    () => ({
      ...state,
      dismissed: dismissedYear === state.year,
      closeTimer,
      dismissCelebration,
      openTimer,
    }),
    [state, dismissedYear, closeTimer, dismissCelebration, openTimer],
  );

  return (
    <NewYearContext.Provider value={value}>
      {children}
      <NewYearCelebration />
    </NewYearContext.Provider>
  );
}
