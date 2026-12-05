# Rapport `/impeccable critique` - `frontend-mockup/` (2026-09-09)

> Copie à la racine pour la revue - le snapshot canonique (utilisé par
> `/impeccable polish`) reste dans `.impeccable/critique/2026-09-09T13-24-55Z__frontend-mockup.md`.
> Cible : `frontend-mockup`. Score : **26/40 (Acceptable)**, 0 P0, 2 P1. Premier
> passage pour cette cible, pas de tendance historique encore.

Method: dual-agent (A: Impeccable critique Assessment A · B: Impeccable critique Assessment B)

## Design Health Score

| # | Heuristic | Score | Key Issue |
|---|-----------|-------|-----------|
| 1 | Visibility of System Status | 3 | Skeleton loaders, toasts, spinner+text-change during payment all present |
| 2 | Match System / Real World | 3 | FCFA, Ivorian phone format, Wave/Orange Money, Cocody/Yopougon; "Bonsoir" greeting hardcoded regardless of actual time of day |
| 3 | User Control and Freedom | 3 | Cancel/confirm everywhere, but no overlay closes on Escape (verified live) |
| 4 | Consistency and Standards | 3 | Strong card/button grammar; broken by two raw unstyled `<input type="file">` |
| 5 | Error Prevention | 3 | Price/quantity/time validated with plain-language toasts, not co-located with the field |
| 6 | Recognition Rather Than Recall | 3 | Nav always labeled; partner dashboard Edit/Delete icons rely on `title` tooltip only |
| 7 | Flexibility and Efficiency | 1 | No shortcuts, no bulk/duplicate action - sharpest on the partner dashboard, a repeat-use tool |
| 8 | Aesthetic and Minimalist Design | 3 | Clean, warm, photography-led; native file input and desktop dead-space dent it |
| 9 | Error Recovery | 3 | Messages specific and plain-language, but global-toast, not field-anchored |
| 10 | Help and Documentation | 1 | One contextual note (payment "surprise box" disclaimer) is the only in-app help |
| **Total** | | **26/40** | **Acceptable** |

All 10 heuristics scored (none n/a): 4 of 6 screens (Home, Community, Profile, Store Dashboard) are Operate-mode task surfaces where flexibility and help genuinely apply.

## Design Specificity Verdict

**LLM assessment**: Not a reskinned template. Real food photography carries every screen; Wave/Orange Money brand colors are deliberately preserved unchanged in `PaymentModal.jsx` for payment credibility rather than absorbed into the app palette; FCFA formatting, Ivorian phone patterns, named Abidjan neighborhoods run throughout the mock data; olive/stone replace generic green/slate consistently. The strongest evidence is a product mechanic, not a skin: `CommunityScreen.jsx` withholds a neighbor's exact pickup address until a reservation is confirmed - a privacy-conscious decision specific to peer-to-peer free-food exchange. Where it drops back to category-interchangeable: `AuthScreen.jsx`'s registration card and all of `StoreLoginScreen.jsx` fall back to the single most generic web layout - a small white card floating dead-center on a flat gray field - at exactly the two points the brief says this must not happen on desktop.

**Deterministic scan**: `impeccable detect --json frontend-mockup/src` - exit 2, 21 files scanned, 2 findings, both `gray-on-color` in `StoreDashboard.jsx:308` and `:315`. **Both are false positives**, confirmed by direct code reading: they're icon-button hover pairs (`text-stone-400 hover:text-blue-500 hover:bg-blue-50`) - the static scanner co-occurs the resting-state text color with the hover-state background regardless of variant prefix; the two classes never paint together.

**Visual overlays**: Live injection succeeded (Playwright + `impeccable live-server`, preflight mutation confirmed) across 5 views × 2 viewports (390×844, 1440×900). Anti-pattern counts: Landing 8, Home 9, Voisins 3, Profile 14, Partner dashboard 12-13. One flagged finding - a claimed 1.0:1 contrast ("`#e7e5e4` on `#e7e5e4`", described as near a "carousel-arrow control") - **I traced and confirmed this is also a false positive**: there is no carousel/arrow control anywhere in the current code (the old hero slideshow was removed earlier in this project). The actual match is `AuthScreen.jsx:58`'s hero subtitle (`text-stone-200`, hex `#e7e5e4`) against `App.jsx:28`'s root wrapper (`bg-stone-200`, same hex) - an unrelated ancestor several levels up the tree. The subtitle's real painted background is the hero photo + dark gradient overlay (absolutely-positioned `<img>` + `<div>`, not a CSS `background-color`), which the tool can't see; verified live via `getComputedStyle` that the paragraph's own `background-color` is `transparent`. The remaining live-injected findings are corroborated independently (see Priority Issues below) and treated as real.

## Cognitive Load

0–1 checklist failures - low (good). Single focus, grouping, chunking, working memory, progressive disclosure (the address-reveal-after-confirm pattern) all pass. Partial fail on visual hierarchy specifically at desktop widths with sparse content (Community/Profile with 3-4 cards): the page's dominant visual event becomes the empty gray field below the content, not the content itself.

## Emotional Journey

Strong peak-end execution: `ReservationSuccessModal.jsx` closes both flows with a checkmark, a locally-generated QR code, a large pickup code, numbered next steps. The payment modal pre-empts anxiety about paying for unknown contents with an inline reassurance box placed exactly where doubt would occur. No real emotional valleys; the closest is the missing Escape-key affordance (a control gap, not a distress point).

## Overall Impression

The system is more specific and more considered than it looks at first glance - the address-reveal mechanic and the deliberate Wave/Orange-Money color exception both show real product thinking, not template assembly. The gap is desktop composition at exactly the two moments this project has already had to fix once before (header/hero, grids): the *login/auth cards* and the *bottom tab nav* are still doing the "shrink the mobile layout to a centered island" thing the brief rules out, just one layer deeper than what got fixed last round.

## What's Working

1. **Payment-brand color exception is a specific, considered choice, not slop.** Real Wave/Orange Money colors stay in `PaymentModal.jsx` instead of being reskinned into the app palette - users need to recognize their actual payment method, and it's the one place the app deliberately breaks its own rules for a reason.
2. **Address-reveal-after-confirmation** (`CommunityScreen.jsx`) is genuine product thinking baked into the UI - protects a stranger's home address until commitment on both sides, not just a UI flourish.
3. **Restrained orange as a hierarchy tool**: everyday actions ("Réserver," "Voir les détails") use `bg-stone-900`; orange is reserved for the highest-stakes CTAs (hero, payment, reservation success) - keeps the brand color meaningful instead of diluting it.

## Priority Issues

**[P1] Auth/login screens regress to a generic centered-card desktop pattern**
- **Why it matters**: `AuthScreen.jsx`'s registration card (`max-w-sm`) and all of `StoreLoginScreen.jsx` render as a small white card floating dead-center on flat `stone-200`, at 1440×900 - confirmed by live screenshot. These are conversion/task surfaces, exactly where the "must work properly on desktop, no dead gray margins" constraint applies - and it's currently the least-authored moment in the app, directly under a hero that already solved this problem with an asymmetric split.
- **Fix**: Give these two screens a real desktop composition - mirror the hero's asymmetric split (photography/brand panel beside the form) or bring supporting content alongside the card instead of leaving it to float alone.
- **Suggested command**: `/impeccable layout`

**[P1] Bottom tab nav has no desktop-adapted variant**
- **Why it matters**: `BottomNav.jsx` renders the identical `fixed bottom-0` mobile strip at 1440px, with no top-nav/rail alternative. On `CommunityScreen`/`ProfileScreen` with only 3-4 cards of real content, this produces a large dead gray gap between content and a nav pinned at the literal bottom of a 900px+ viewport - confirmed with real (non-skeleton) content at both viewports.
- **Fix**: Add a `md:` breakpoint navigation (top bar or left rail) rather than stretching a mobile widget down a tall viewport.
- **Suggested command**: `/impeccable layout`

**[P2] Text contrast below WCAG AA on real informational text, not decorative**
- **Why it matters**: Corroborated independently two ways - the live-injected detector measured 7 instances on the Profile screen alone (2.6:1-3.8:1 against a 4.5:1 requirement, e.g. `#a6a09b on #ffffff`), and a direct code audit (done separately, for `ARCHITECTURE_FRONTEND.md`) found the same root cause: `text-stone-400` used on white/light backgrounds for meaningful content, not decoration - `ProfileScreen.jsx:80` ("Vous n'avez aucun don en cours"), `CommunityScreen.jsx:80` (the message explaining the address will be revealed after confirmation - precisely the message you want a user to actually read), `ReservationSuccessModal.jsx:22/41` (code/detail labels). Usages of the same class on dark backgrounds (headers) are fine.
- **Fix**: Bump these specific instances to `text-stone-500`/`600` (still visually secondary, but above 4.5:1 on white).
- **Suggested command**: `/impeccable polish`

**[P2] No overlay in the app dismisses on Escape**
- **Why it matters**: Verified live on both the payment modal and the meal-detail bottom sheet - Escape does nothing. `Modal.jsx`/`BottomSheet.jsx` back 6+ overlays (payment, reservation success, confirm dialog, create-meal, mission/partner info) with zero keydown handling.
- **Fix**: One `keydown` effect in `Modal.jsx` and `BottomSheet.jsx` fixes every instance app-wide - a shared-component fix, not six separate ones.
- **Suggested command**: `/impeccable harden`

**[P2] Star-rating tap targets are ~16px with zero padding, five in a row**
- **Why it matters**: `ProfileScreen.jsx`'s `StarRating` wraps only a `w-4 h-4` icon per button, `gap-0.5` between five siblings - well under the 44×44 minimum, on the exact entry/mid-range Android hardware this product explicitly targets, at the one moment a user is asked to leave a rating.
- **Fix**: Wrap each star in a button with real padding (e.g. `p-2`) so the tap area grows without inflating the icon.
- **Suggested command**: `/impeccable polish`

## Persona Red Flags

**Casey (Distracted Mobile User)** - primary persona given the explicit entry/mid-range-Android, expensive-data brief:
- Star-rating tap targets (~16px, no padding, row of 5) are exactly what Casey mis-taps one-handed while distracted.
- The two native, unstyled "Choose File / No file chosen" inputs (`StoreDashboard.jsx`, `CommunityScreen.jsx`'s create-meal modal) render inconsistently across Android browsers, breaking the thumb-friendly custom-input pattern used everywhere else.
- Toasts auto-dismiss after 3000ms with no way to re-summon - if Casey looks away mid-toast, the confirmation is gone with no persistent trace beyond the underlying state change.

**Jordan (Confused First-Timer)** - this is a marketplace concept ("panier surprise," free neighbor meals) that needs to explain itself to strangers:
- Partner dashboard's Edit/Delete icons (title-tooltip only, no visible label) are exactly the "icon-only nav with no labels" red flag.
- The one piece of real contextual help in the app (the "your box depends on the day's leftovers" note) appears only inside the payment modal, after commitment - a first-timer skimming the Home grid beforehand has no equivalent explanation of what "panier surprise" means before tapping Réserver.

**Kouassi (project-specific): the small business owner publishing boxes at closing time**
- **Profile**: Runs a boulangerie/pâtisserie alone or with one employee, on a budget Android phone, a few unsold-stock minutes before close each evening.
- **Red flags**: `StoreDashboard.jsx` has no "duplicate box" action - only fresh-create or edit-existing - so Kouassi retypes near-identical title/price/quantity/time fields from scratch every evening instead of cloning yesterday's box. Combined with the raw file input and the complete absence of bulk actions (heuristic 7 = 1/4), the dashboard is the least efficient surface for the person who opens it most often.

## Minor Observations

- Two native unstyled `<input type="file">` controls are the only OS-chrome elements in an otherwise fully custom visual system (`StoreDashboard.jsx`, `CommunityScreen.jsx`).
- `StoreDashboard.jsx`'s "Nouveau panier" form is capped at `max-w-2xl` inside a 1440px viewport, leaving ~450px unused to its right, while the box-list grid immediately below correctly uses the full 3-column width - a convergent finding (raised independently by both the LLM review and the live browser evidence pass) worth reconciling in the same layout pass as the P1 desktop-composition issues above.
- Icon-only Edit/Delete controls in the partner dashboard rely on `title` tooltips alone, which don't reliably surface on touch devices.
- Undersized UI text: the "BETA" badge renders at 10px (`AuthScreen.jsx`) and 9px (`Footer.jsx`), below the detector's floor.
- `ProfileScreen.jsx:92`'s `h3.truncate` (a "Mes dons en cours" card title) was measured overflowing its box by 48px in the live pass - worth a follow-up render check.
- Flat type hierarchy measured on Profile (body 12px / h2 14px / h1 16px / h3 16px, largest adjacent step 1.17:1 vs a 1.25:1 target).
- `HomeScreen.jsx` hardcodes "Bonsoir {name}" regardless of actual time of day.
- Two distinct overlay idioms (centered `Modal` vs. bottom-anchored `BottomSheet`) read as an intentional mobile-native distinction (quick peek vs. transactional flow), not an inconsistency - worth a deliberate confirmation rather than a fix.
- All images carry meaningful, specific `alt` text - a genuine accessibility strength worth preserving.

## Questions to Consider

- If the bottom tab bar is the app's entire desktop navigation story today, is a real desktop information architecture coming later, or is desktop meant to stay a secondary surface - and should that be stated as a constraint rather than read as an oversight?
- The payment-brand color exception shows the team already knows when to break the app's own palette for a good reason - could that same instinct extend to the partner dashboard, which currently looks visually identical to the consumer app despite serving a completely different (B2B, daily-repeat-use) audience?
- Kouassi re-enters near-identical box listings every evening with no duplicate/template action - is the dashboard designed for someone opening it once to explore, or for someone using it as a five-minute daily chore? The current design reads like the former.
