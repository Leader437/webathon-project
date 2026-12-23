# WapsiLoad — UI/UX Guidelines & Design System

> Skill routing for implementation (per project owner's global rules): **landing / public marketing pages → `design-taste-frontend`**; **product UI behind login (dashboards, forms, tables, tracking) → `frontend-design`**; review/polish passes → `impeccable`. All of them must use the tokens below so the product reads as one system.

## 1. Subject, audience, primary job

- **Subject:** shared road freight on Pakistan's intercity corridors — trucks, kg, routes, return legs, delivery proof.
- **Audience:** truck owners on phones (often on the road, one-handed, bright sunlight, patchy 4G) and small-business shippers on phone or desktop who count every rupee.
- **Primary job:** make *free space on a truck going your way* instantly legible — how much, on which route, at what price, and how much it saves.

The visual identity comes from the subject's own world: the maroon lacquer and copper of Pakistani truck panels, painted signage lettering, highway route boards, and the truck bed itself. It should feel like a dependable working tool with local character — not a generic SaaS dashboard and not truck-art kitsch.

## 2. Design tokens

### 2.1 Colour

Burgundy, porcelain and copper (since 2026-12-23). Values live only in `frontend/src/styles/index.css`; components use the token names, never a hex value. The exceptions are static files that cannot read CSS: `public/` icons, manifest and share image, and `theme-color` in `index.html`. The Easypaisa and JazzCash badges keep those companies' own colours.

| Token | Hex | Role |
|---|---|---|
| `ink` | `#22141A` | Primary text, icons. |
| `muted` | `#6B5D64` | Secondary text (5.5:1 on limewash). |
| `limewash` | `#F3F1F3` | App background, a cool porcelain. |
| `sheet` | `#FFFFFF` | Raised surfaces: panels, inputs, dialogs. |
| `lacquer` | `#6D1733` | **Action.** Primary buttons, active navigation, selection. (white text 11.5:1) |
| `marigold` | `#ECB48F` | **Cargo.** Soft copper: booked space on load bars, the brand mark, the main button on dark bands. Text on it is `ink`; copper-coloured text on light uses `marigold-ink #87471F`. |
| `cobalt` | `#2A5275` | **Route.** Route lines, tracking, links. (7.3:1 on limewash) |
| `success` | `#1C6849` | **Good outcome.** Delivered, verified, resolved, money earned or saved. (5.8:1 on success-50) |
| `chili` | `#C4351A` | Errors, destructive actions, rejected/cancelled. |
| `dust` | `#DCD5D9` | Borders, dividers, empty capacity. |
| `night`, `night-2`, `night-3` | `#310D1A`, `#421626`, `#571F33` | Dark bands: landing page, admin sidebar, sign-in panel. `ember #8F2848` is their glow. |

Status backgrounds: `lacquer-50 #F6E8EC`, `marigold-50 #FCEFE6`, `cobalt-50 #E4ECF3`, `success-50 #E2F1E9`, `chili-50 #FDEBE5`.

Status colours: Requested → marigold-50/ink · Accepted → cobalt-50/cobalt · Picked up / In transit → cobalt · Delivered → success-50/success · Rejected / Cancelled / Expired → chili-50/chili (expired uses muted).

**Rules:** marigold always means cargo/booked weight; cobalt always means route/movement; lacquer always means the next action and never a good outcome, because burgundy reads as a warning there; success is only for good outcomes. Every state is also conveyed by text or icon, not colour alone.

### 2.2 Typography

- **Archivo** (variable, `wdth` 62–125, `wght` 100–900), self-hosted via Fontsource.
  - Display (H1/H2): `wdth 125` (expanded), `wght 800`, tight tracking `-0.01em` — echoes painted freight lettering. Used as an active element: the route name in the hero and on trip pages ("Lahore — Multan — Karachi") is set in expanded display type.
  - Headings H3/H4: `wdth 100`, `wght 700`.
  - Body/UI: `wdth 100`, `wght 400/500`; line-height 1.5; max line length 70ch.
  - Figures (kg, PKR, dates, codes): `wdth 87` (semi-condensed), `wght 600`, `font-variant-numeric: tabular-nums`. **No monospace face** for data labels.
- **Noto Nastaliq Urdu** (subset, `font-display: swap`) only for Urdu city names shown under English names on route lines.

Scale (major third, 1.25, base 16 px): 12.8 · 16 · 20 · 25 · 31.25 · 39 · 48.8 · 61. Mobile H1 caps at 39; desktop hero up to 61.
No all-caps labels, no eyebrow labels above headings, no single accented word in headlines.

### 2.3 Spacing, radius, elevation

- Spacing on a 4 px base: 4, 8, 12, 16, 24, 32, 48, 64, 96.
- Radius by hierarchy (not one radius everywhere): controls 6 px · panels 10 px · bottom sheets/dialogs 16 px (top corners) · pills/status 999 px · load bar 3 px (it is a physical object).
- Elevation: borders (`dust`) first. One shadow only, for floating layers (dialogs, sheets, toasts): `0 8px 24px -8px rgb(22 53 46 / 0.25)`.

### 2.4 Iconography
lucide-react, 1.75 px stroke, 20 px default, 24 px in bottom navigation. A custom truck glyph is used for the brand mark only.

## 3. Signature components (where boldness is spent)

### 3.1 Load bar ("truck bed")
A horizontal bar drawn as a truck bed: segmented every 500 kg (thin `dust` ticks), **booked = solid marigold**, **pending requests = marigold diagonal hatch**, free = `sheet` with dashed `dust` outline. Labels beneath in tabular figures: `2,300 kg booked · 700 kg requested · 3,000 kg free`. Sizes: `lg` on trip manage page, `md` in lists, `sm` inline in search results. On accept, the booked segment grows to its new width (250 ms ease-out) — the one app-wide motion moment. Accessible as `role="meter"` with `aria-valuenow/max` and a text equivalent.

### 3.2 Route line
Vertical (mobile) or horizontal (desktop) line in cobalt with stop nodes; city name in English plus Urdu beneath. The shipper's segment (pickup → drop) is drawn thicker with filled nodes; stops outside the segment are dimmed. On tracking, passed stops are filled, current stop has a soft pulse (disabled under reduced motion), check-in notes hang off the line with timestamps.

### 3.3 Price breakdown
Three rows, right-aligned tabular figures: *Your price (800 kg × Rs 9/kg)* · *Full truck, estimated (Mazda)* · *You save*. The word "estimated" is always present on the comparison row.

Everything else stays quiet: plain lists with dividers, no card grids for data, restrained colour.

## 4. Layout

- **Public pages:** 12-column grid, max width 1200 px, left-aligned text.
- **App shell:**
  - Mobile (< 768 px): top bar (title + context action) and **bottom tab bar** for thumb reach. Carrier: Home · Trips · Requests (badge) · Trucks · Account. Shipper: Home · Find space · Shipments · Account.
  - Desktop (≥ 1024 px): 240 px left rail with the same items, content max width 1100 px.
- Content left-aligned; numbers right-aligned in tables; primary action bottom-fixed on mobile forms (inside safe area), top-right on desktop.
- Breakpoints: `sm 640`, `md 768`, `lg 1024`, `xl 1280`. Design at 360 px first.

### Key screen wireframes

Search results (shipper, mobile):
```
┌───────────────────────────────┐
│ Multan → Karachi  · 800 kg  ✎ │  ← criteria summary (edit opens sheet)
│ Sat 12 Dec ±2 days   Sort: Price
├───────────────────────────────┤
│ LAHORE ─ ●MULTAN ━━━━ ●KARACHI│  route, segment highlighted
│ Thu 10 Dec · Mazda · ★4.7 (23)│
│ [██████▒▒░░░░░] 3,000 kg free │  load bar sm
│ Rs 7,200          Save ~Rs 31k│
├───────────────────────────────┤
│ …next trip…                   │
└───────────────────────────────┘
```

Trip manage (carrier):
```
┌────────────────────────────────────────────┐
│ LAHORE — MULTAN — KARACHI     (display type)│
│ Thu 10 Dec · LES-1234 · Open                │
│ [█████████████▒▒▒▒░░░░░░░░░░] load bar lg   │
│ 2,300 booked · 700 requested · 3,000 free   │
├──────── Requests (2) ───────────────────────┤
│ Ali Traders ★4.8 · 700 kg textiles          │
│ Multan → Karachi · Rs 6,300   [Reject][Accept]
├──────── Booked (3) ─────────────────────────┤
│ WL-7K2Q9M · 800 kg · Accepted [Mark picked up]
├──────── Check-ins ──────────────────────────┤
│ [Check in at current city]                  │
└────────────────────────────────────────────┘
```

Public tracking (receiver):
```
┌───────────────────────────────┐
│ Shipment WL-7K2Q9M            │
│ In transit · last seen Sukkur │
│ 2h ago                        │
│ ● Multan      picked up 09:10 │
│ ● Sukkur      check-in 14:05  │
│ ○ Hyderabad                   │
│ ○ Karachi     delivery        │
│ Have your delivery code ready │
└───────────────────────────────┘
```

## 5. Page inventory

| Route | Page | Audience | Key components |
|---|---|---|---|
| `/` | Landing | Public | Hero with live route + load bar demo, how matching works, Karachi → Lahore worked example (estimates), for carriers / for shippers, trust (code + photo + tracking), footer |
| `/login`, `/register` | Auth | Public | Phone input with `+92` prefix, password with show toggle, role choice as two large options |
| `/track/:token` | Public tracking | Receiver | Status header, route line with check-ins, delivery code reminder, proof photo when delivered |
| `/app` | Dashboard (role-specific) | Both | Carrier: earnings, avg load factor, pending requests, upcoming trips, 6-month earnings bars. Shipper: total saved, active shipments, recent list |
| `/app/search` | Find space | Shipper | City pickers, date, weight, flexibility; results list |
| `/app/trips/:id` | Trip detail & request booking | Shipper | Route line, load bar, carrier profile, price breakdown, booking form |
| `/app/shipments` | My shipments | Shipper | Filter tabs (Active / Delivered / Closed), list |
| `/app/shipments/:id` | Shipment detail | Shipper/Carrier | Status timeline, delivery code + share link (shipper), contact after acceptance, rating form after delivery |
| `/app/my-trips` | My trips | Carrier | Tabs (Open / On the road / Completed), load bars |
| `/app/my-trips/new` | Post return trip | Carrier | Stepper: truck → route stops (drag to reorder) → date & capacity → rate with suggestion → review |
| `/app/my-trips/:id` | Manage trip | Carrier | Load bar lg, requests, booked shipments with next-action buttons, start trip, check-in, deliver dialog (code + camera) |
| `/app/requests` | All pending requests | Carrier | Across trips, newest first |
| `/app/trucks` | Trucks | Carrier | List + add/edit sheet |
| `/app/account` | Account | Both | Profile, password, log out |
| `/u/:id` | Public profile | Logged in | Rating summary, recent reviews |
| `*` | Not found | All | Plain message + way home |

## 6. States

- **Loading:** skeletons shaped like the real content (route line skeleton, load bar skeleton). First API call after idle may hit a Render cold start: after 4 s show "Starting up the server — this can take up to a minute on first load."
- **Empty:** an invitation to act, e.g. carrier trips: "No return trips yet. Post your next return trip so shippers can book your free space." [Post return trip]. Search: "No trucks on Multan → Karachi in these dates. Try ±5 days or a nearby city."
- **Error:** what happened + how to fix, in the interface's voice, never apologetic or vague: "This truck now has 650 kg free, less than your 800 kg. Lower the weight or choose another trip." Network errors offer *Try again*.
- **Success:** toasts reuse the action's verb: *Accept* → "Booking accepted", *Confirm delivery* → "Delivery confirmed".

## 7. Motion

- One orchestrated moment per surface: landing hero (truck bed fills as two shipments drop in along the route, once, ~1.6 s); in-app the load bar growing on accept.
- Responsive motion only otherwise: sheets slide from bottom (200 ms), dialogs fade/scale (150 ms), status pill cross-fade on change.
- No scroll-triggered fade-ins on every section, no hover lift on every card.
- `prefers-reduced-motion: reduce` → all transitions ≤ 1 ms, pulse disabled.
- Implementation: CSS transitions/keyframes; no animation library unless the landing hero genuinely needs one (decided in Phase 3 under `design-taste-frontend`).

## 8. Forms

- Labels above fields, helper text below, error text replaces helper in `chili` with icon.
- Phone: fixed `+92` prefix, numeric keypad (`inputmode="numeric"`), formatted `3XX XXXXXXX`.
- Weight: numeric keypad, suffix "kg", quick chips (250 · 500 · 1,000 · 2,000).
- Money: prefix "Rs", rate per kg with one decimal allowed.
- City picker: searchable combobox with keyboard support; recent cities first.
- Validate on blur, re-validate on change after first error; submit button shows progress and is disabled while pending; server field errors mapped to fields.
- Delivery dialog: 6 separate code boxes with auto-advance + paste support; camera input (`accept="image/*" capture="environment"`), preview before submit.

## 9. Accessibility (WCAG 2.1 AA)

Contrast ≥ 4.5:1 for text (tokens chosen to pass); 3:1 for UI boundaries. Visible focus ring: 2 px `cobalt` outline + 2 px offset. All interactive targets ≥ 44 × 44 px on touch. Semantic landmarks, one H1 per page, skip link. Dialogs trap focus and return it. Live regions for toasts and status changes. Form errors linked with `aria-describedby`. Route line exposes an ordered list to screen readers.

## 10. Writing & vocabulary

Plain words from the user's world, sentence case, active verbs. Same name for the same action everywhere.

| Concept | Use | Avoid |
|---|---|---|
| A posted trip | **Return trip** | Listing, lane |
| Available capacity | **Free space** (kg) | Inventory, slots |
| Shipper action | **Request booking** | Submit |
| Carrier decisions | **Accept** / **Reject** | Approve/deny |
| OTP | **Delivery code** | OTP (in UI), PIN |
| Location update | **Check in** | Ping, geo-update |
| Final step | **Confirm delivery** | Complete, finish |
| Comparison | **Full truck, estimated** | Market price |

Figures: always label estimates ("estimated", "~"). Currency `Rs 7,200`; weights `800 kg`; dates `Thu 10 Dec`.

## 11. Design review against generic defaults (record of decisions)

| First instinct | Why it was generic | Revised to |
|---|---|---|
| Amber/yellow accent on near-black ("construction" look) | Default dark + single bright accent | Light, cool limewash base; marigold reserved strictly for cargo |
| Warm cream background with serif headings | The most common generated look | Cool whitewash + expanded grotesque lettering from truck signage |
| Monospace for kg/PKR figures | Template chrome | Archivo semi-condensed with tabular numerals |
| Grid of identical rounded result cards with shadows | SaaS card kit | Divided list rows led by the route line; radius varies by hierarchy |
| Hero = big stat + gradient | Default hero | Hero = the product's own mechanism: a live route with a truck bed filling |
| Truck-art patterns everywhere | Kitsch, noisy for daily use | One restrained marigold scallop edge on the brand mark / hero truck bed only |

## 12. Implementation record (frontend, 2026-12-06)

Where each guideline lives in code (`frontend/src`):

| Guideline | Implementation |
|---|---|
| Tokens (§2) | `styles/index.css` `@theme`: ink, limewash, sheet, lacquer, marigold (cargo), cobalt (route), chili, dust, muted; radii control 6 / panel 10 / sheet 16 / bed 3; Archivo variable with `.font-display` (wdth 125) and `.figures` (wdth 87, tabular) |
| LoadBar (§3) | `components/domain/LoadBar.tsx` — `role="meter"`, booked solid marigold, pending hatched, 500 kg ticks, legend |
| RouteLine (§3) | `components/domain/RouteLine.tsx` — inline and vertical; booked segment in cobalt; Urdu names; passed/current stops for tracking |
| Price honesty (§10) | `components/domain/PriceBreakdown.tsx` — every full-truck figure labelled "estimated" |
| OTP + photo proof | `components/domain/OtpInput.tsx`, `features/shipments/DeliverDialog.tsx`, `lib/image.ts` (≤ 1 MB JPEG) |
| States (§6) | `components/ui/States.tsx` — Skeleton/ListSkeleton, EmptyState (always with a next action), ErrorState (maps API error codes to copy, retry) |
| Forms (§8) | `components/ui/Field.tsx` (label `htmlFor`, `aria-invalid`, `aria-describedby`), RHF + Zod schemas per page, server `details.fields` mapped onto fields (`lib/validation.ts`) |
| Layout (§4) | `layouts/AppShell.tsx` — 248 px rail on desktop, top bar + bottom tabs on mobile, skip link; `layouts/AuthLayout.tsx` |
| Dialogs | `components/ui/Dialog.tsx` — native `<dialog>` (focus trap + Esc), bottom sheet on mobile |
| Motion (§7) | Landing hero entrance and one load-bar fill moment; `prefers-reduced-motion` disables both |
| Cold start (KI-1) | `app/guards.tsx` BootScreen adds a "server waking" line after 4 s |

Landing page: built with the `design-taste-frontend` rules applied by hand (one idea per section, a hard fact on the first screen, real product UI rather than illustration); the skill's scripted finish gate was not run because of the deadline. Product UI follows `frontend-design`.
