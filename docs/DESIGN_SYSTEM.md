# Design system

> **North star:** the quiet confidence of Google/Android system pages on a warm café menu board.
> Generous space, one clear action per view, deliberate typography, layered surfaces instead of flat white, and
> motion that explains cause and effect in 120–300 ms.

Tokens live in `tailwind.config.js`; surface recipes and motion variables live in `src/index.css`; contrast pairs are
enforced in `src/__tests__/palette.test.js`.

## 1. Canvas → surface → action (three tiers)

The old "everything is a light pastel card" rule was limiting. The system now has three deliberate tiers:

| Tier | Role | Rule |
|---|---|---|
| **Canvas** | The room the content sits in | Storefront: rich coffee brown (`coffee-950` surround, `coffee-900` app column) with a subtle warm radial glow. Console/invoice/login: cream/sage backdrops. Canvases can be dark. |
| **Surface** | Cards, tiles, sheets, rows, banners | Brand pastel clouds (`surface-sage*`, `surface-apricot`) OR clean cream cards (`cream-50` + `cream-300` ring). Sheets/modals stay light for legibility. Use elevation to separate from the canvas. |
| **Action** | Primary CTAs, prices, active pills, toggles, steppers, focus | Saturated `leaf-700` / `sun-500`; `sun-300` for prices/accents **on dark coffee**. Never mute an action. |

Contrast rules stay non-negotiable: text on sage/apricot is `leaf-900/950` or `sun-900`; text on coffee is `cream-50`
(primary), `coffee-200` (secondary), `sun-300` (price/accent); never white on orange; never cream text on pastel.
Every documented pair is tested ≥ 4.5:1 (graphics ≥ 3:1).

## 2. Colour tokens

### Brand (sampled from the logo)
| Token | Hex | Use |
|---|---|---|
| `leaf-700` | #286334 | Primary button, active pill, wordmark |
| `leaf-800` / `900` / `950` | #1E4B28 / #143219 / #0C2012 | Console sidebar rail, receipt backdrop, deep text |
| `sun-500` | #E4830E | Add button, badges, success disc, PAID stamp |
| `sun-300` | #F6B95E | Prices and accent labels **on coffee** |
| `cream-50` / `100` | #FDFCF6 / #FBF8EE | Light cards/sheets / console canvas |
| `cream-200` / `300` / `400` | #F4EEDC / #E9E2CC / #D4CBAE | Console surround, borders, dividers |
| `ink-500 … 900` | #5C6B61 … #121C16 | Text on light surfaces (500 is the lightest body tone on cream) |
| `#25D366` | WhatsApp green | Only round WhatsApp buttons |

### Menu canvas (coffee)
| Token | Hex | Use |
|---|---|---|
| `coffee-950` / `900` | #1B110A / #2A1C12 | Page surround + storefront app canvas |
| `coffee-800` / `700` / `600` | #3F2C1C / #5A3F28 / #755536 | Sticky controls, inactive pills, search field, borders |
| `coffee-300` / `200` | #CFB38E / #E4D1B8 | Search placeholder / secondary copy on coffee |

### Brand-aware pastel surfaces
| Token | Hex |
|---|---|
| `sage-100 … 700` | 100 #E6EFE8 · 200 #CFE0D4 · 300 #B7D0BE · 400 #9DBEA5 · 500 #93B49A · 600 #81A78A · 700 #6B9275 |
| `apricot-100 … 500` | 100 #FBEBD7 · 200 #F8E2C6 · 300 #F5DAB8 · 400 #EDC897 · 500 #E3B578 |

| Class (`src/index.css`) | Where | Recipe |
|---|---|---|
| `.surface-sage` | hero card, right sub-hero, overview hero | `sage-400 → sage-600` + white cloud glow + 1 px highlight |
| `.surface-sage-tile` | product tiles, no-photo tiles, thumbnails | `sage-400 → sage-500` + cloud |
| `.surface-apricot` | left sub-hero, avatars, fee calculator | `apricot-300 → apricot-400` + cloud |

Third-party: `opay` teal/navy only on OPay UI; WhatsApp green only on WhatsApp buttons.

## 3. Layout & rhythm
- **Storefront:** `max-w-md` app column centred on large screens, coffee canvas, `shadow-frame`; mobile full-width.
  Order: glass header (56 px) → status banners (only when needed) → hero (`15.6svh`, 134–180 px) → sub-hero
  (`13svh`) → sticky category rail (56 px) → continuous 2-column dish grid → footer. Page gutters `px-4`; grid gap
  `12 px × 16 px`.
- **Console:** responsive shell — `< lg`: full-width content with hamburger; `≥ lg` (1024 px): fixed **256 px left
  sidebar** + `max-w-2xl` content column. No bottom tab bar. Header 56 px, glass (`bg-cream-50/90 backdrop-blur`).
- **Auth / invoice / receipt:** centred single card, comfortable 28–32 px padding.
- **Spacing:** 4/8 px grid; cards 16–20 px padding; section gaps 16–20 px; safe-area insets respected everywhere.
- **Radius:** chips/pills `rounded-full`; inputs/cards `rounded-xl`/`rounded-2xl`; feature cards and sheets
  `rounded-3xl`; sheets on phones `rounded-t-3xl`.
- **Elevation:** `card` (resting cards), `card-hover`, `frame` (app column), `fab`/`bar` (floating nav/tray), shadows
  tinted brand dark — no pure-black drop shadows. On coffee, separation comes from contrast + border + shadow.

## 4. Typography
Self-hosted latin variable woff2 in `public/fonts/` (preloaded + precached; never Google Fonts links).

- **Display:** Plus Jakarta Sans 700–800 — page titles, section headlines, big numbers.
- **Body/UI:** Outfit 400–700 — labels, nav, body, prices (tabular-nums for money).
- **Floor:** 12 px is the minimum readable size; inputs ≥ 16 px on mobile (prevents iOS zoom).
- **Scale:** 12 px eyebrow/helper · 13–14 px body/card · 16 px input/body-large · 20–24 px titles · 28–32 px
  hero/account numbers.
- **Eyebrows:** 12 px, 700, uppercase, `tracking-[0.28em]`, accent colour (`sun-300` on coffee, `sun-700` on cream).

## 5. Navigation patterns
- **Storefront:** floating dark **island** bottom-centre (Home · Favorites · Profile) with sliding active pill and a
  round orange chat orb to its right; a soft bottom scrim (`coffee-950 → transparent`) keeps menu text from bleeding
  behind it; the tray bar stacks above.
- **Console:** **collapsible left sidebar** — hamburger button in the header opens a slide-in drawer on phones and
  tablets; on `≥ lg` it becomes a fixed dark `leaf-950` rail with brand mark, signed-in user card, icon+label nav
  (active item = cream pill), and Sign out at the bottom. Esc / backdrop closes the drawer, focus is trapped, body
  scroll locked, `aria-current="page"` on the active item.
- **Sticky category rail:** icon pills follow scroll (`useScrollSpy`), active pill scrolls into view, magnifier
  collapses the rail into a search field; right edge fade is narrow (`w-16`) and never overlaps the last pill.

## 6. Motion language
Tokens in `tailwind.config.js` (`duration-fast/base/slow` = 120/200/300 ms; `ease-standard` =
`cubic-bezier(0.2, 0, 0, 1)`; `ease-emphasized` = `cubic-bezier(0.34, 1.56, 0.64, 1)`) and CSS variables
`--motion-*` / `--ease-*`.

| Moment | Motion |
|---|---|
| Press (`.press`) | scale 0.97, 120 ms standard |
| Hover / colour state | 120–200 ms standard |
| Overlay backdrop | fade in 200 ms / out 150 ms |
| Sheets / chat | slide up 350 ms / down 150 ms (kept mounted for exit) |
| Console sidebar | translate + visibility 300 ms standard; backdrop fades 200 ms |
| Storefront intro | 500 ms stage transitions; strips `?welcome=1` when done |
| Hero rotation | blur/scale out-in 140/60/200 ms (waits for image decode; instant if reduced motion) |
| Nav active pill | 300 ms emphasized |
| Skeleton | shimmer 1.4 s linear, tone-matched to surface |

`prefers-reduced-motion: reduce` collapses transitions/animations globally to ~0 ms and switches scroll behaviour to
auto; JS-driven motion (`useHeroRotation`, scroll spy) must check it too.

## 7. Icons & imagery
- **Icons:** line-art 24×24 grid, 1.6 stroke, round caps/joins, `currentColor` via `CategoryIcon` (all/meals/protein/
  starters/bites/beverages/soups) and `lucide-react` elsewhere. New category icons belong in
  `src/components/icons/` + `lib/categoryIcons.js`.
- **Food photos:** every dish photo full-bleed `object-cover`; 4:3 on cards, modal and console previews; 2-column cards
  use 400w srcset, modal uses 800w. Missing photo → category icon on the sage tile (never a wrong photo). `FoodImage`
  only. Legacy `imageStyle` metadata is ignored.

## 8. Components (current)
| Area | Components |
|---|---|
| Primitives | `Button` (primary/secondary/sun/whatsapp/danger; sm/md/lg), `IconButton`, `Sheet`, `AddControl`, `QuantityStepper`, `FoodImage`, `FormField` + `formStyles` |
| Storefront | `Header` (glass), `HeroCarousel`, `SubHero`, `CategoryBar`, `MenuSections`, `ProductCard`, `ProductModal`, `SwallowComboModal`, `CartBar`, `CartDrawer`, `FavoritesView`, `ProfileView` (guest + account, order history/reorder), `BottomNav` (island + scrim), `ShareSheet`, `MenuIntro`, `StatusBanners`, `StorefrontFooter`, `InfoSheet`, `ChatWidget` |
| Console | Shell `MerchantPage` + `ConsoleSidebar`, `OverviewPanel`, `MenuManager`/`StaffMenuPanel`, `LayoutManager`, `OrdersPanel`, `ShoppingPanel`, `BooksPanel`, `SettingsPanel` + cards, `QrPanel`, `NotificationsBell`, `MerchantLogin`, `LoginPanel` |
| Pages | `StorefrontPage`, `MerchantPage`, `LoginPage`, `InvoicePage`, `MockPaymentPage`, `NotFoundPage` |

## 9. States & accessibility
- **States:** every screen ships loading (skeleton/`role="status"`), empty (icon + one-line guidance + action), error
  (inline `role="alert"`), disabled (reduced opacity, no shadow) and offline (PWA saved menu + banner).
- **Accessibility baseline (WCAG 2.2 AA):** semantic buttons/links, 36 px minimum tap targets (44 px preferred),
  `aria-label` on icon-only controls, visible `focus-visible` sun ring, overlays are `role="dialog"`/`aria-modal`
  with Esc + focus trap + scroll lock, `aria-current` for active navigation, reduced-motion support, no meaning by
  colour alone.
- **Contrast:** every documented text/surface pair is unit-tested; add pairs when introducing a new surface.

## 10. Performance & platform fit
- Storefront main chunk ≈ 115 KB gzip (budget 150 KB); console/invoice/demo/login/demo backend/supabase client load
  lazily per route. Keep new libraries out of the storefront entry or dynamic-import them.
- Images are optimised 4:3 JPEGs with `srcset`; hero LCP image is `loading="eager" fetchPriority="high"`; below-fold
  images lazy by default.
- Use `svh` (not `vh`/`dvh`) for viewport heights; respect `env(safe-area-inset-*)`; service worker precaches the app
  shell and fonts for offline menu browsing.
- Verify layout at 320 px, 360 px, 390 px and desktop; no horizontal scroll; inputs 16 px to avoid iOS zoom.

## 11. Guardrails (what not to regress)
1. Brand tokens only — no raw hex except WhatsApp/OPay.
2. Actions stay saturated; cards/sheets stay on the surface tier; canvases may be dark coffee (storefront) or cream
   (console).
3. No rounded-full buttons with hand-rolled motion classes — use `Button`/`IconButton`/`.press`.
4. Never reintroduce the console bottom tab bar; navigation is the sidebar (drawer < lg, rail ≥ lg).
5. Never put white text on `sun-500`; never put `leaf-700` text on `coffee-900` (use `sun-300`/`cream`).
6. 12 px type floor; 16 px inputs; 4/8 px spacing rhythm.
7. Every new surface/text pair gets a `palette.test.js` pair.
8. Motion must stay in the 120–300 ms range and keep a reduced-motion fallback.

## 12. Change log
- **2026-12-30:** Rewrote the system from light-only pastel cards to layered canvas/surface/action tiers; added the
  coffee menu canvas, ambient glow, bottom nav scrim; replaced the console bottom tab bar with the responsive left
  sidebar; documented fluid widths, elevation, motion matrix and verification gates.
- **2026-10-31:** Eucalyptus + apricot brand-aware pastel surfaces; suya skewer icon; search collapses to magnifier.
- **2026-10-27:** Motion tokens, UI primitives, 12 px type floor, self-hosted fonts.
