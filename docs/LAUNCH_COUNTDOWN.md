# Launch / New Year countdown

A New Year countdown is built into the storefront (and all routes):

- **Header pill** (before the info/tray icons): `NY 12d 4h`. It appears only in the last 45 days before New Year (or
  whenever a test override is present), ticking in **Africa/Lagos** time (UTC+1, no DST). The accessible label says
  e.g. “New Year 2027 in 12 days 4 hours. Open the countdown timer.”
- **Central live timer**: clicking the pill opens a full-screen timer showing the **current** count as
  days / hours / mins / secs cells, with the logo and “JAY'S BISTRO” beneath it. It keeps ticking live; **click anywhere**
  on screen (or press Esc) closes the timer without affecting the real midnight celebration.
- **Final 10 seconds**: the countdown hands off to a centred full-screen overlay showing **10 → 1** with a pop
  animation, the logo and “JAY'S BISTRO”.
- **Midnight**: the overlay turns into a **Happy New Year!** celebration with canvas fireworks, the new year and a
  short brand message. **Click anywhere** (or press Esc / Enter / Space) to continue — there is no button or text
  prompt. It auto-clears after 45 seconds; scroll is locked while open. Reduced-motion users get the same message
  without fireworks.

## Interactive preview

- **Click the New Year pill in the header** → opens the central **live timer** (the current count, not the final 10s).
  The timer is display-only — there is no click-to-skip; only the real countdown reaching zero starts the celebration.
  Clicking anywhere on the timer (or pressing Esc) closes it.
- **Click anywhere on the celebration** or press Esc to dismiss it and return to the menu.
- To preview the celebration on demand, use `/?ny=celebrate` (or `/?ny=3` to watch the final 10s hand off automatically).

## Testing the transition and celebration via URL

Open the app with a query parameter on any route (e.g. `/?ny=15`):

| URL | What happens |
|---|---|
| `/?ny=15` | Header pill counts 15s → at 10s the central overlay appears → at 0 the fireworks celebration plays (`?ny=3` for a quick test). |
| `/?ny=celebrate` | Jumps straight to the Happy New Year celebration (without waiting for midnight). |
| `/?ny=10` | Starts immediately in the final overlay. |

The override runs from the moment the page loads (`ny=seconds`), so `?ny=15` gives 5 seconds of pill before the
central overlay. Remove `ny` to return to the real countdown. The countdown is driven by `src/lib/newYear.js`
(`newYearTargetMs`, `newYearTimeline`, `countdownState`, `parseCountdownOverride`) with unit tests in
`src/__tests__/newYear.test.js`.

Real schedule: 1 January 00:00 Africa/Lagos = 31 December 23:00 UTC. After the 45 s celebration window, the pill stays
hidden until the next 45-day season (December).
