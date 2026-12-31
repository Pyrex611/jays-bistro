# Launch / New Year countdown

A New Year countdown is built into the storefront (and all routes):

- **Header pill** (before the info/tray icons): `New Year 12d 4h` (compact `NY 12d 4h` on narrow phones). It appears only
  in the last 45 days before New Year (or whenever a test override is present), ticking in **Africa/Lagos** time
  (UTC+1, no DST). The accessible label/tooltip says e.g. “New Year 2027 in 12 days 4 hours”.
- **Final 10 seconds**: the pill hands off to a centred full-screen overlay showing **10 → 1** with a pop animation.
- **Midnight**: the overlay turns into a **Happy New Year!** celebration with canvas fireworks, the new year, a short
  brand message and a **Back to the menu** button (Esc also closes it). It auto-clears after 45 seconds; scroll is
  locked while open. Reduced-motion users get the same message without fireworks.

## Interactive preview

- **Click the New Year pill in the header** → opens the central final countdown (10 → 1) immediately, then flows into the
  fireworks celebration.
- **Click the big countdown number** in the final view → jumps straight to the celebration (works in the real final 10s
  and in the preview). A small “Tap the number to preview the celebration” hint shows during previews/test overrides.
- **Click “Back to the menu”** or press Esc to dismiss the celebration.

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
