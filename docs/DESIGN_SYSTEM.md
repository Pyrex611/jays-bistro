# Design system

Source: the Bonti HTML draft, re-skinned for Jay's. Tokens live in `tailwind.config.js`.

## Layout
- App column: `max-w-md` centred, `bg-ink-50`, `shadow-frame`, on an `bg-ink-100` page. Mobile = full width.
- Vertical rhythm: header (56 px) → status banners (only when needed) → hero (pt-2.5) → sub-hero (mt-2) → menu section (pt-2) with the sticky category bar (56 px) → footer. Page gutters `px-4`.
- Hero: single rotating dish card on the sage surface — image, description, price chip and add control — at `h-[15.6svh] max-h-[180px] min-h-[134px]` (≈20% taller than the old 13svh strip). Swipe left/right to change; no dots or pause pill overlay. Content blurs out and unblurs after the next image decodes; if it is already loaded, the blur is a brief transition-only swap. The "Welcome to Jay's Bistro" eyebrow stays.
- Above-the-fold target (360×740 and 390×844): header, hero, sub-hero, the pill bar and the first row of dishes. Verify on a real phone: this sandbox has no browser.
- Bottom navigation: a floating dark "dynamic island" pill (Home, Favorites, Profile line icons, sliding active pill) pinned bottom-centre, with the round chat orb on its right; the tray bar stacks above it, and the footer keeps bottom padding so content clears it.
- The open/closed + pickup/delivery strip is gone: that information lives behind the **(i)** button (`InfoSheet`) and in the footer.

## Colour (sampled from the logo)
| Token | Hex | Use |
|---|---|---|
| `leaf-700` | #286334 | **Logo green.** Primary buttons, active pill, wordmark, hero cards (with `leaf-900`) |
| `leaf-800` / `leaf-900` | #1E4B28 / #143219 | Product tile behind dishes, receipt page background |
| `sun-500` | #E4830E | **Logo orange.** Add button, price chip, badges, success disc, PAID stamp |
| `sun-400` → `sun-500` | #EE9B2D → #E4830E | Left sub-hero card (text `leaf-950`) |
| `cream-100` / `cream-50` | #FBF8EE / #FDFCF6 | **Logo background.** App background / cards |
| `cream-200` / `-300` | #F4EEDC / #E9E2CC | Page surround, borders |
| `ink-900` … `ink-500` | #121C16 … #5C6B61 | Text (green-tinted neutrals). `ink-500` is the lightest allowed for body text (≥ 4.5:1 on cream) |
| `#25D366` | WhatsApp green | Only the round WhatsApp buttons |
| `coffee-900` / `coffee-950` | #2A1C12 / #1B110A | **Menu canvas.** Storefront app column / page surround (replaced cream-100/200 on the menu) |
| `coffee-800` / `coffee-700` | #3F2C1C / #5A3F28 | Sticky header/category bar controls, inactive pills, search field |
| `coffee-200` / `coffee-300` | #E4D1B8 / #CFB38E | Secondary copy / search placeholder on coffee |
| `sun-300` | #F6B95E | Menu prices and accents on coffee (dish name uses `cream-50`) |

Orange never carries white text (contrast); it carries `leaf-950`.

### Menu canvas (adopted 2026-12-30)
The storefront menu sits on a rich coffee-brown canvas (`coffee-900`, page surround `coffee-950`) while the product
cards stay sage tiles, hero/sub-hero stay sage/apricot, and sheets/tray/modal stay cream. Header, sticky category bar,
search, dish labels, favourites/profile page headings and footer surround use the coffee tokens with `cream-50` /
`coffee-200` text and `sun-300` prices. Console, invoice/receipt, login and demo-payment pages keep their cream
surfaces. Contrast pairs are enforced in `src/__tests__/palette.test.js`.

## Methodology: brand-aware soft pastel (adopted 2026-10-27; final values chosen 2026-10-31)

> **Surfaces are pastel tints of the brand hues. Actions stay saturated. Text stays deep.**

| Tier | Used for | Rule |
|---|---|---|
| Surface | cards, tiles, hero/sub-hero, no-photo tiles, banners, chips, panels, receipt/invoice/login backdrops, console cards | tints of brand green (hue ≈134°) / orange (hue ≈34°) + cream; diagonal two-stop gradient + soft white radial glow ("cloud") |
| Action | buttons, active pill, tray bar, stepper, add button, prices, toggles, focus rings | saturated `leaf-700` / `sun-500`, unchanged |
| Text | all copy | `leaf-900` / `leaf-950` / `ink-*` on pastel; never cream text on pastel, never white on orange; body ≥ 4.5:1 |

**Chosen palette:** option **C "Eucalyptus"** for every green surface (`sage-*`), and option **A "Sage Mist"'s orange** for the left sub-hero (`apricot-*`). Previews: `docs/design/palette-options.png`.

| Token | Hex |
|---|---|
| `sage-100 … 700` | 100 #E6EFE8 · 200 #CFE0D4 · 300 #B7D0BE · 400 #9DBEA5 · 500 #93B49A · 600 #81A78A · 700 #6B9275 |
| `apricot-100 … 500` | 100 #FBEBD7 · 200 #F8E2C6 · 300 #F5DAB8 · 400 #EDC897 · 500 #E3B578 |

| Class (`src/index.css`) | Where | Gradient |
|---|---|---|
| `.surface-sage` | hero cards, right sub-hero, overview hero, icon chips | `sage-400 → sage-600` + glow |
| `.surface-sage-tile` | product tiles, no-photo tiles, thumbnails, modal image area | `sage-400 → sage-500` + glow |
| `.surface-apricot` | left sub-hero, order avatars, fee calculator | `apricot-300 → apricot-400` + glow |

Cloud recipe: `linear-gradient(135deg, c1, c2)` + `radial-gradient(120% 90% at 20% 15%, rgba(255,255,255,.35–.45), transparent 60%)` + 1 px inner highlight.
Text on sage: `leaf-950` / `leaf-900`. Text on apricot: `sun-900`. Price chip: `sun-500` with `leaf-950`.
**Enforcement:** `src/__tests__/palette.test.js` computes WCAG contrast for every documented pair and checks that surfaces stay light and actions saturated; PR check "no saturated card surfaces".

## Type
Body **Outfit** 400–700 · Display **Plus Jakarta Sans** 700–800, both self-hosted as latin variable woff2 in `public/fonts/`
(preloaded in `index.html`, precached by the service worker, so no third-party font request; the latin subset includes ₦).
**12 px is the floor for readable copy** (labels, helper text, nav); eyebrows are 12 px uppercase with tracking.
Scale: 12 px floor/helper · 13–14 px card/body · 16 px inputs · 24 px titles.

## Motion language
Tokens live in `tailwind.config.js` (`duration-fast/base/slow` = 120/200/300 ms; `ease-standard` = `cubic-bezier(0.2,0,0,1)`,
`ease-emphasized` = `cubic-bezier(0.34,1.56,0.64,1)`) and as CSS variables in `src/index.css` (`--motion-*`, `--ease-*`).
- **Press** (`.press`): every button/tappable control scales to 0.97 over 120 ms standard easing.
- **Enter**: overlays fade 200 ms (`animate-fade-in`); sheets/chat slide up 350 ms (`animate-slide-up`).
- **Exit**: overlays fade out 150 ms (`animate-fade-out`); sheets/chat slide down 150 ms (`animate-slide-down`) — `Sheet` and
  `ChatWidget` keep themselves mounted for the exit, drawers already transition via transform.
- **Hero / intro**: blur swap 140/60/200 ms, intro stage transitions 500 ms, nav pill uses `ease-emphasized` 300 ms.
- All animations and transitions collapse to ~0 ms under `prefers-reduced-motion`.

## Primitives (`src/components/ui/`)
- `Button` — pill button: variants `primary`, `secondary`, `sun`, `whatsapp`, `danger`; sizes `sm`/`md`/`lg`.
- `IconButton` — round icon-only control (`surface`, `primary`, `soft`, `ghost`, `overlay`, `overlayMuted`, `danger`;
  sizes `sm`–`xl`, always with `aria-label`).
- `Sheet` — accessible bottom sheet (focus trap, Esc, scroll lock, enter/exit animation), used by storefront and console.
- `FoodImage`, `QuantityStepper`, `AddControl`, `FormField` / `formStyles`.
Use these before hand-writing the same pill/round-button classes in a new component.

## Icons
Line-art, 24×24 grid, 1.6 stroke, round caps/joins, `currentColor` (`components/icons/CategoryIcon.jsx`): **all** (cloche), **meals** (plate + cutlery), **protein** (suya skewer: three separated chunks on a stick with a handle knob; rendered options in `docs/design/skewer-final.png`), **starters** (samosa), **bites** (burger), **beverages** (Arabian tea glass), **soups** (steaming bowl) + a WhatsApp glyph in the same style. Add new icons there and in `lib/categoryIcons.js`.

## Components
| Component | Notes |
|---|---|
| `Header` | Sticky, translucent, safe-area aware. Logo (36 px round) + name + location; tray button with pop badge |
| `HeroCarousel` | Single rotating sage card (full-bleed 4:3-style cover image 38 % left, description, price chip, `AddControl`), up to 6 featured dishes; swipe; autoplay 8 s; blur-out/swap/blur-in (140/60/200 ms when cached, waits for decode otherwise; instant under reduced motion); no dot or pause overlay |
| `SubHero` | Left horizontal **apricot**, right vertical **sage**; defaults are the two Arabian teas (ids 7 and 10); falls back to one full-width card |
| `CategoryBar` | Sticky under the header, 56 px. Six pills with line-art icons (no "All"); the active pill follows the scroll (`useScrollSpy`) and slides into view; tapping a pill smooth-scrolls to its group. A magnifier sits at the end of the row; tapping it swaps the pills for the search field (same strip) |
| `MenuSections` | One continuous grid. No repeated category headings: each group's first card is the scroll anchor (`data-group-start`) with an `sr-only` heading for screen readers. Search replaces the grid with ranked results |
| `ProductCard` | 4:3 sage tile with every dish photo cropped full-bleed (`object-cover`); no-photo dishes show the category icon on the same tile. **Add control lives on the tile's bottom-right corner** (no layout shift): round **+** → **− 2 +**; **−** at 1 removes; "Sold out today" state. Swallow dishes keep the round **+** and open `SwallowComboModal` instead. Heart toggle (top-right) saves the dish to Favorites on this device |
| `BottomNav` | Floating dark "dynamic island" pill, bottom-centre: **Home**, **Favorites**, **Profile** with line icons and a sliding active pill, plus a round orange **chat orb** to its right that opens the concierge; tabs shrink at <380 px so the row fits 320 px; safe-area aware |
| `FavoritesView` | Dishes hearted on this device (`jb:favorites:v1`), with an empty state that links back to the menu |
| `ProfileView` | Customer details prefilled from the last checkout (`jb:customer:v1`) and saved back for future checkouts; loyalty card (`Level 1–10`, progress to next) and the full perks ladder — ₦250,000 spent is Level 3 (personal jug) |
| `AddControl` | Shared round **+** / **− qty +** control used on cards, hero and modals; exposes accessible labels and pressed/decrement states |
| `ShareSheet` | Bottom sheet with WhatsApp, X, Facebook, Telegram and Copy link; dish links use canonical `/dish/:id` URLs whose static pages carry OG/Twitter image previews |
| `MenuIntro` | Full-screen two-tap welcome overlay on `/menu?welcome=1` (logo/name → welcome copy → menu); focus-trapped, reduced-motion aware, strips `?welcome=1` on finish |
| `StorefrontFooter` | Sage card: address, WhatsApp/call, hours, delivery/pickup summary and FAQ `<details>`; respects the mobile safe area |
| `InfoSheet` | Behind the **(i)** header button: open/closed, hours (today highlighted), address, pickup note, delivery areas with fee + ETA, free-delivery/minimum, WhatsApp + call |
| `StatusBanners` | Only when needed: orders paused, closed with auto-pause on, or the merchant's announcement |
| `ProductModal` | Centred sheet, 4:3 full-bleed cover image area, stepper or "Add to tray"; swallow dishes show "Choose soup & protein" which opens `SwallowComboModal` |
| `SwallowComboModal` | Bottom sheet for semo, pounded yam, amala, fufu and garri: required soup (Soups category) + optional protein (Protein category, excluding complete dishes like isi-ewu, pepper soup and nkwobi); adds all picked parts to the tray as separate lines, with the running total in the footer |
| `CartBar` | Sticky "View tray · ₦X" pill |
| `CartDrawer` | Tray → details step. Footer: round WhatsApp button + Checkout |
| `Receipt` | Cream paper, torn edge, stamp **PAID** (live) / **TEST** (mock, test key) / **DEMO** (demo payment); zone, delivery and online-payment-fee lines; prints to PDF. Sits on a sage backdrop |
| `MockPaymentPage` | Demo-only stand-in for Paystack (`/pay/demo/:id`): card / transfer / USSD, processing steps, simulate failure |
| Console | Tabs: Overview, Menu, Home, Orders, Settings. The Overview quick actions include a **Menu QR code** card that jumps to the Settings QR section; the branded menu QR generator (`QrPanel`: logo centre, dot style, quiet zone, brand colours, PNG/SVG download, destination `/menu?welcome=1`); `Badge` tones: good, warn, demo, soon, bad |
| `ChatWidget` | Opened from the chat orb right of `BottomNav` on every storefront view; bottom-sheet chat, 16 px input; calls server-side `/api/chat` so no AI key ships to the browser. Without a Gemini key it runs a deterministic demo concierge that still adds/removes dishes, quotes prices and summarises the tray |

## Image guidance (for the Phase 2 dashboard)
- **Standard:** every dish photo uses the same full-bleed `object-cover` treatment: 4:3 tiles on cards, product modal and console previews; hero panels and thumbnails use full-bleed cover crops of the same source. Legacy `imageStyle` metadata is ignored.
- **Source:** landscape-friendly 4:3 crop, ≥ 800 px wide, subject centred.
- **Delivery:** seed photos in `public/menu` are optimised to 4:3 800×600 JPEG (quality 74, mozjpeg, progressive) plus a 400×300 `-400.jpg` variant (`npm run images:optimize`). `FoodImage` emits `srcSet`/`sizes` for local seed photos: cards and the hero load the 400w file, the product sheet loads the 800w file; remote Unsplash and uploaded photos are untouched.
- **Head:** `SeoHead` updates the prerendered title/meta/OG/JSON-LD tags in place (no runtime Helmet dependency); console, invoice and demo-payment pages use `usePageHead` for title/robots/theme-color.
- Max upload 5 MB; stored ≤ 1000 px JPEG.

## Motion (legacy summary)
`fade-in` 200 ms (overlays), `pop` 300 ms (badge), drawer slide 300 ms, hero blur swap 140/60/200 ms, intro stage transitions 500 ms. All disabled or shortened under `prefers-reduced-motion`. See **Motion language** above for the current tokens.

## Share previews
Dish links use `https://jays-bistro.vercel.app/dish/:id`. `npm run build` prerenders static HTML with absolute HTTPS `og:image`, title, description and JSON-LD so WhatsApp and other crawlers (which do not execute JS) show the dish image and title. WhatsApp caches previews per URL; changed dish images may need a new share URL or cache expiry to refresh.
