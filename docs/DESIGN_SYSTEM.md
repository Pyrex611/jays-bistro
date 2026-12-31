# Design system

> **North star:** the quiet confidence of Google/Android system pages on a warm café menu board — generous space,
> one clear action per view, deliberate typography, layered surfaces instead of flat white, and motion that explains
> cause and effect in 120–300 ms.

Tokens live in `tailwind.config.js`; surface recipes and motion variables live in `src/index.css`; contrast pairs are
enforced in `src/__tests__/palette.test.js`.

## 1. Palette — Espresso · Oat · Leaf · Ember

Four families, no cool-green/mint drift:

| Family | Role | Scale anchors |
|---|---|---|
| **Espresso** | Dark canvas & controls | `espresso-950 #1A120D` surround · `900 #281D15` app column · `800 #3D2C1F` pills/search · `200 #E3D2BE` secondary text · `300 #CDB49A` placeholder |
| **Oat** | Paper, cards, warm sand surfaces | `oat-50 #FDFCF6` sheets · `100 #FBF8EE` logo cream/cards · `200 #F4EEDC` surround · `400 #D4CBAE` tile light · `500 #C3AC8E` · `600 #AE9370` deep sand · `700 #947A5B` |
| **Leaf** | Brand green & primary actions | `leaf-700 #286334` (logo anchor) · `800/900/950` deep text/sidebar · `100–200` subtle chips |
| **Ember** | Logo orange & warm accents | `ember-500 #E4830E` (logo anchor) · `ember-400 #F1B36A` prices/accents on espresso · `ember-200/300` soft warm surfaces · `ember-900 #5E3010` text on soft ember |

Warm neutral **ink** (`ink-500 #665C50` … `ink-900 #14100D`) replaces the old green-tinted neutrals. `opay` teal/navy
is third-party only (OPay button); WhatsApp green `#25D366` only on WhatsApp buttons.

### Three tiers
| Tier | Role | Rule |
|---|---|---|
| **Canvas** | Room content sits in | Storefront: espresso`950` surround, espresso`900` column with a subtle warm radial glow. Console/invoice/login: oat backdrops. Canvases can be dark. |
| **Surface** | Cards, tiles, sheets, rows, banners | Warm sand clouds (`surface-oat*`) or soft ember (`surface-ember`) for the left sub-hero; paper cards `oat-50` + `oat-300` ring for console/sheets. Sheets stay light for legibility. |
| **Action** | CTAs, prices, active pills, toggles, steppers, focus | Saturated `leaf-700` (primary) and `ember-500` (accent); `ember-400` for prices/accents on espresso. Never mute an action. |

Contrast is non-negotiable: text on oat is `leaf-900/950` or `ink-*`; text on soft ember is `ember-900`; on espresso
use `oat-50` primary, `espresso-200` secondary, `ember-400` prices; never white on `ember-500`; never cream on light pastel.
Every documented pair is tested ≥ 4.5:1 (graphics ≥ 3:1).

### Surface recipes (`src/index.css`)
| Class | Where | Gradient |
|---|---|---|
| `.surface-oat` | hero card, right sub-hero, overview hero, loyalty card | `oat-500 → oat-600` + white cloud + 1 px highlight |
| `.surface-oat-tile` | product tiles, no-photo tiles, thumbnails | `oat-400 → oat-500` + cloud |
| `.surface-ember` | both sub-hero cards, avatars, fee calculator, transaction icon | `ember-200 → ember-300` + cloud |

Shadows are warm/espresso-tinted (`rgba(40,29,21,…)`), never green or pure black.

## 2. Layout & rhythm
- **Storefront:** `max-w-md` app column centred on espresso; mobile full-width. Floating island header (56 px pill, 8 px top inset) → status
  banners (only when needed) → hero (`15.6svh`, 134–180 px) → sub-hero (`13svh`) → sticky category rail (56 px) →
  continuous 2-column grid → footer. Gutters `px-4`; grid gap 12×16 px.
- **Console:** responsive shell — `< lg`: full-width content with hamburger; `≥ lg` (1024 px): fixed **256 px left
  sidebar rail** + `max-w-2xl` column. No bottom tab bar.
- **Auth / invoice:** centred card, 28–32 px padding.
- **Spacing:** 4/8 px grid; cards 16–20 px padding; section gaps 16–20 px; safe-area insets respected.
- **Radius:** pills `rounded-full`; inputs/cards `rounded-xl`/`rounded-2xl`; features/sheets `rounded-3xl`.
- **Elevation:** `card`, `card-hover`, `frame`, `fab`, `bar` (espresso-tinted). On espresso, separate with contrast,
  borders and shadow rather than pure lightness.

## 3. Typography
Self-hosted latin variable woff2 in `public/fonts/` (preloaded + precached; never Google Fonts links).

- **Display:** Plus Jakarta Sans 700–800 — page titles and big numbers use **700** for calm hierarchy; **800** only
  for totals/KPIs (`font-display … font-bold`, numbers `font-extrabold`).
- **Body/UI:** Outfit 400–700 — labels, nav, body, prices (`tabular-nums` for money).
- **Type scale:** 12 px floor/eyebrow/meta · 13–14 px body/card · 16 px input · 18–20 px section titles · 24–32 px
  page/hero titles. Never below 12 px; mobile inputs ≥ 16 px (prevents iOS zoom).
- **Eyebrows:** 12 px, 700, uppercase, **tracking `0.16–0.2em`** (max `0.2em`; no wide 0.28–0.3em template tracking).
  Use them sparingly — one per section, never stacked in the same card.
- **Copy tone:** plain, warm, specific. Use **Favourites** (UK), “Owner password sign-in” (not break-glass jargon),
  examples in placeholders (`e.g. Ada Obi`), short sentences; no repeated state labels (e.g. no “In stock” on every row).

## 4. Navigation
- **Storefront:** floating dark islands top and bottom — header pill (brand · countdown · info · tray) and bottom nav (Home · Favourites · Profile) with sliding active pill + orange chat orb;
  soft bottom scrim (`espresso-950 → transparent`) so menu text never bleeds behind it.
- **Console:** collapsible left sidebar — hamburger opens slide-in drawer on phones/tablets; fixed dark espresso rail on
  desktop with brand, user card, icon+label nav (cream active pill) and Sign out. The rail and console header island use espresso brown to match the storefront. Focus trapped, Esc/backdrop closes,
  scroll locked, focus restored.
- **Category rail:** icon pills follow scroll (`useScrollSpy`), active pill centres; magnifier swaps the rail for
  search; right edge reserved before the search button.

## 5. Motion language
Tokens in `tailwind.config.js` (`duration-fast/base/slow` = 120/200/300 ms; `ease-standard`, `ease-emphasized`) and CSS
`--motion-*` / `--ease-*`. Press `.press` = scale 0.97 / 120 ms; overlays fade 200/150 ms; sheets slide 350/150 ms;
sidebar translate 300 ms; intro 500 ms; hero blur 140/60/200 ms; skeleton shimmer 1.4 s; nav pill 300 ms emphasized.
`prefers-reduced-motion: reduce` collapses everything to ~0 ms; JS motion checks it too. No mount-time animation on
repeated controls (e.g. add buttons animate only on state change).

## 6. Touch, states & accessibility
- **44 px minimum tap target** on every button/link/control (48 px preferred for primary); inputs 48 px; switches keep
  a 44 px hit area around the 28 px track. Icon-only controls always carry an `aria-label`.
- **States:** loading (skeleton/`role="status"`), empty (icon + one-line guidance + action), error (`role="alert"`),
  disabled (reduced opacity, no shadow), offline (saved menu + banner).
- **WCAG 2.2 AA:** semantic elements, visible `focus-visible` ember ring, overlays `role="dialog"`/`aria-modal` with Esc
  + focus trap + scroll lock, `aria-current` for nav, reduced motion, meaning never by colour alone.
- **Contrast:** add a `palette.test.js` pair for every new text/surface combination.

## 7. Icons & imagery
- Line-art 24×24, 1.6 stroke, round caps/joins, `currentColor` (`CategoryIcon` + lucide). New category icons go in
  `src/components/icons/` + `lib/categoryIcons.js`.
- Food photos full-bleed `object-cover`, 4:3 on cards/modal/console previews; 400w cards, 800w modal; missing photo →
  category icon on the oat tile (never a wrong photo). `FoodImage` only; legacy `imageStyle` ignored.

## 8. Components
Primitives: `Button` (primary/secondary/sun→ember/whatsapp/danger; sm/md/lg), `IconButton` (all ≥44 px),
`Sheet`, `AddControl`, `QuantityStepper`, `FoodImage`, `FormField`/`formStyles`. Storefront: `Header`, `HeroCarousel`,
`SubHero`, `CategoryBar`, `MenuSections`, `ProductCard`, `ProductModal`, `SwallowComboModal`, `CartBar`, `CartDrawer`,
`FavoritesView`, `ProfileView`, `BottomNav`, `ShareSheet`, `MenuIntro`, `StatusBanners`, `StorefrontFooter`, `InfoSheet`,
`ChatWidget`. Console: `MerchantPage` + `ConsoleSidebar`, `OverviewPanel`, `MenuManager`/`StaffMenuPanel`,
`LayoutManager`, `OrdersPanel`, `ShoppingPanel`, `BooksPanel`, `SettingsPanel` + cards, `QrPanel`, `NotificationsBell`,
`LoginPanel`/`MerchantLogin`. Pages: `StorefrontPage`, `MerchantPage`, `LoginPage`, `OAuthCallbackPage`, `InvoicePage`,
`MockPaymentPage`, `NotFoundPage`.

## 9. Performance & platform
Storefront main chunk ≈ 114 KB gzip (budget 150); console/invoice/demo/login/auth/PDF libraries lazy-loaded. Images
optimised 4:3 JPEGs with `srcset`; hero `loading="eager" fetchPriority="high"`; others lazy + async decode. Use `svh`
not `vh`/`dvh`; respect `env(safe-area-inset-*)`; service worker precaches shell + fonts. Verify 320/360/390 px and
desktop; no horizontal scroll; inputs 16 px.

## 10. Guardrails
1. Brand tokens only — no raw hex except WhatsApp/OPay.
2. Only four palette families (espresso, oat, leaf, ember) + warm ink; no mint/sage/apricot drift.
3. Actions saturated; cards from surface tier; canvases espresso (storefront) or oat (console/auth).
4. No console bottom tab bar — sidebar only.
5. Never white on `ember-500`; never `leaf-700` text on `espresso-900` (use `ember-400`/`oat-50`).
6. 12 px type floor; 16 px inputs; uppercase eyebrow tracking ≤ 0.2em; 44 px minimum tap targets.
7. Every new surface/text pair gets a `palette.test.js` pair.
8. Motion 120–300 ms with reduced-motion fallback; no mount animation on repeated controls.

## 11. Change log
- **2026-12-31:** Header restyled as a floating dynamic-island pill matching the bottom nav; sub-hero cards gained compact 44 px add-to-tray buttons; New Year pill opens a live central timer (display-only, no click-to-skip), celebration dismisses on any click. Console sidebar recoloured espresso brown; console header became a floating island; dish preview gained a Share button opening the share sheet; fixed the notifications sheet being trapped inside the header's backdrop-filter. Console audit fixes: Orders sales/hour bars now render (percentage heights inside auto-height flex rows), Settings no longer overflows horizontally at 320–390 px (compact hours row, shrinkable alerts input), remaining <44 px console targets raised, and the admin header top strip is solid so scrolled content no longer ghosts behind the pill.
- **2026-12-31:** Espresso · Oat · Leaf · Ember palette rework (removed sage/apricot/cream/coffee/sun tokens); unified
  warm ink and shadows; 44 px minimum touch targets across storefront and console; lighter display weights and tighter
  eyebrow tracking; copy fixes (Favourites, owner sign-in, placeholders, member empty state, single stock label).
- **2026-12-30:** Layered canvas/surface/action tiers; coffee canvas; responsive console left sidebar replacing bottom tabs.
- **2026-10-31:** Eucalyptus + apricot pastel surfaces; suya skewer icon; search collapses to magnifier.
- **2026-10-27:** Motion tokens, UI primitives, 12 px floor, self-hosted fonts.
