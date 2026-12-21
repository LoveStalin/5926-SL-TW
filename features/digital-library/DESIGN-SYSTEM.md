# A5 Digital Library — Liquid Glass Design System

> Phase 0 · Design foundation  
> Scope: homepage only. Standalone audio/video player pages are out of scope.

## 1. Design direction

**Glass Light**: a bright, calm, editorial interface with translucent surfaces, restrained blue accents, soft depth and clear typography. The goal is to make the library feel like a carefully designed learning product—not a dashboard covered in effects.

### Principles
- Content first: books, documents and learning resources remain the visual focus.
- Glass with purpose: translucency is reserved for navigation, floating controls and selected surfaces.
- Soft depth: use layered surfaces, fine borders and broad low-contrast shadows rather than heavy glow.
- Quiet motion: transitions communicate state and hierarchy; they must not compete with reading.
- Consistency: one type family, a controlled spacing scale and reusable component tokens.

## 2. Color system

| Token | Value | Intended use |
|---|---|---|
| Canvas | `#F5F5F7` | Main page background |
| Surface | `#FFFFFF` | Cards and solid panels |
| Surface raised | `#FFFFFF` | Dialogs and elevated panels |
| Ink | `#1D1D1F` | Main text |
| Ink secondary | `#6E6E73` | Supporting text |
| Ink muted | `#86868B` | Tertiary metadata |
| Accent | `#0071E3` | Primary actions and links |
| Accent hover | `#0077ED` | Hover/active accent |
| Accent subtle | `rgba(0, 113, 227, .08)` | Selected and informational states |
| Border | `rgba(0, 0, 0, .06)` | Quiet separators |
| Border strong | `rgba(0, 0, 0, .10)` | Input and control boundaries |
| Glass | `rgba(255, 255, 255, .72)` | Translucent surfaces |
| Focus | `#0071E3` | Keyboard focus ring |
| Danger | `#D92D20` | Error states |

Avoid pure-black large surfaces, neon green accents and excessive gradients on the homepage. Existing media artwork and book covers may retain their original colors.

## 3. Typography

### Font family
Use **Inter** as the primary modern sans-serif family, with a system sans-serif fallback. The font must support Vietnamese diacritics and all three interface locales (Vietnamese, English and Simplified Chinese). Do not depend on proprietary SF Pro files or redistribute unlicensed font files.

Recommended stack:
`Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`

Weights: 400, 500, 600 and 700. Use 800 only for rare display emphasis. Remove Times New Roman and legacy serif assignments from homepage typography during implementation. This does not authorize changes to standalone player pages.

### Type scale
| Role | Desktop | Mobile | Weight / line height |
|---|---:|---:|---|
| Display | 64–76px | 40–48px | 700 / 1.04 |
| H1 | 48–56px | 36–42px | 700 / 1.08 |
| H2 | 34–40px | 28–32px | 600 / 1.15 |
| H3 | 22–26px | 20–22px | 600 / 1.25 |
| Body large | 18px | 16px | 400 / 1.65 |
| Body | 15–16px | 14–16px | 400 / 1.6 |
| Label | 13px | 12–13px | 500–600 / 1.4 |
| Caption | 12px | 11–12px | 400–500 / 1.45 |

Use fluid sizing with `clamp()` where appropriate. Avoid overly tight letter spacing on Vietnamese text.

## 4. Glass materials

| Material | Fill | Blur | Border |
|---|---|---:|---|
| Navigation glass | white at 72–82% | 20–24px | white/black hairline |
| Floating control | white at 76–86% | 16–20px | black at 6% |
| Soft panel | white at 82–90% | 12–16px | black at 5–6% |
| Solid card | white | none | black at 5–6% |

Glass must preserve text contrast. Avoid placing small text directly over busy video without a supporting scrim. On iOS Safari and low-power devices, reduce blur and provide a readable opaque fallback.

## 5. Shape, spacing and elevation

### Radius
- Small controls: 10–12px
- Inputs and compact cards: 14–16px
- Main cards and panels: 20–24px
- Hero glass panels / large surfaces: 26–30px
- Pills: 999px

### Spacing scale
Use a 4px base: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80 and 96px. Desktop content width should remain comfortable and centered; mobile gutters should be 20–24px.

### Shadow language
- Resting card: broad, very low-contrast shadow.
- Hover card: slightly stronger shadow and a small upward shift (1–3px).
- Floating glass: soft ambient shadow, never a hard dark outline.
- Avoid multiple stacked glows and large saturated shadows.

## 6. Controls and component states

- Primary button: blue fill, white text, pill or 14px radius, clear hover/pressed/disabled states.
- Secondary button: translucent or white surface, subtle border, dark text.
- Inputs: white surface, quiet border, blue focus ring; preserve existing validation and error behavior.
- Cards: clean white surface, restrained border, image/cover receives priority.
- Selected filters: subtle blue-tinted surface and clear text contrast.
- Focus: visible 2–3px focus ring with offset; never remove keyboard focus indicators.
- Disabled: visibly inactive without relying on color alone.

## 7. Motion

- Micro-interactions: 160–220ms.
- Panel and navigation transitions: 220–320ms.
- Easing: ease-out or a restrained spring curve.
- Keep existing 3D bookshelf behavior; redesign its presentation, not its underlying interaction model.
- Respect `prefers-reduced-motion`; remove decorative movement when requested.
- Do not animate large blur filters continuously.

## 8. Editorial microcopy

Short, purposeful lines may be used as section introductions, hero statements or small captions. They should feel confident and minimal, not like generic marketing slogans.

### Primary line
**Tri thức. Chạm là hiểu.**

### Additional approved directions
- **Mở trang sách. Mở thế giới.**
- **Một chạm. Ngàn ý tưởng.**
- **Đọc để khám phá. Học để vươn xa.**
- **Nơi tri thức hội tụ.**
- **Tìm điều bạn muốn biết.**
- **Mỗi trang sách, một chân trời.**

Use one strong line per major section at most. Do not scatter slogans across every card or control. Keep functional labels literal and accessible. Localize editorial copy properly for English and Simplified Chinese rather than forcing Vietnamese wording into other locales.

## 9. Accessibility and performance

- Maintain readable contrast for body text and controls.
- Never communicate status by color alone.
- Preserve semantic heading order, labels and accessible names.
- Use reduced blur and solid fallback surfaces on constrained devices.
- Avoid layout shifts and avoid relying on fixed `100vh` for mobile hero sizing.
- Keep touch targets comfortably sized and prevent glass overlays from covering controls.
- Preserve current iPhone Safari stability; validate portrait and landscape layouts.

## 10. Scope and non-goals

In scope: homepage navigation, video hero overlay and typography, main hero, 3D bookshelf presentation, catalog/search/filter cards, account/publishing surfaces and homepage responsive styling.

Out of scope: standalone audio/video player page redesign, Firebase/Worker behavior, Firestore rules, data schema, permissions, upload contracts, view counter logic, QR generation, ratings behavior and existing media playback logic.

The existing video source and 3D bookshelf mechanism must remain. The implementation should preserve existing DOM hooks/IDs wherever possible and change presentation before considering any structural markup changes.

## 11. Implementation phases

1. **Phase 0 — Design foundation:** this specification and isolated design tokens.
2. Phase 1 — Navigation, video hero and main hero.
3. Phase 2 — 3D bookshelf and spotlight presentation.
4. Phase 3 — Catalog, search, filters and document cards.
5. Phase 4 — Account and publishing surfaces.
6. Phase 5 — Responsive, accessibility and regression audit.


## 12. Responsive navigation decision

- Desktop and wide tablet: retain the floating top navigation.
- Mobile (700px and below): provide a dedicated three-destination floating bottom dock for Bookshelf, Search and Account.
- Keep the compact top utility header for the A5 brand, language selector and existing site menu; it is not a second primary navigation.
- The bottom dock respects safe-area-inset-bottom, uses a restrained glass material and has a solid fallback when backdrop blur is unavailable.
- Keep the dock clear of page content and the footer. Do not change navigation destinations or existing menu behavior.


## 13. Mobile global navigation

The mobile bottom dock represents the three primary destinations of the wider A5 website, not sections inside Digital Library:
- Home: ../../index.html
- Class Map: ../../features/seatmap/seatingchart.html
- Class Management: ../../features/auth/class-login.html

On mobile, hide the library-only section pills and the redundant hamburger menu. Keep the desktop top navigation and its existing site menu unchanged. The dock labels reuse the existing locale keys.


## 14. Phase 2 implementation notes

The 3D bookshelf presentation uses the Glass Light visual layer while preserving its existing DOM hooks and interaction implementation:
- Light gallery-style stage with a restrained blue ambient highlight.
- Translucent category filter container and clearer selected state.
- Light shelf surface, navigation controls and spotlight panel.
- Responsive category scrolling and spotlight stacking on narrow screens.
- Reduced-motion and no-backdrop-filter fallbacks.

No bookshelf JavaScript, item data, ratings, open/details actions, category filter behavior or backend contracts were changed. Visual validation on real mobile Safari remains required before proceeding.


## 15. Phase 3 implementation notes

The Library Catalog visual layer was redesigned without changing catalog markup or JavaScript:
- Search field: translucent glass surface, integrated search glyph, refined focus state.
- Catalog heading and status row: modern sans-serif typography and quieter metadata.
- Document grid: brighter gallery-style thumbnails, refined 3D cover presentation, softer card elevation and consistent radii.
- Card content: improved hierarchy for type, title, description and view count.
- Actions: clearer primary Open/Play and secondary QR actions.
- Responsive layout: single-column cards on narrow screens and two-column tablet grid.
- Reduced-motion and no-backdrop-filter fallbacks retained.

The existing search query, filtering, thumbnail rendering, QR modal, open-item behavior, view counts and admin delete logic were left in the existing JavaScript module unchanged. Browser-level validation remains pending.


## 16. Phase 4 implementation notes

The Account & Publishing visual layer was updated in CSS only:
- Login/register card, mode switch, labels and fields use the Glass Light system.
- Account identity, role chip, diagnostics rows and status messaging receive clearer hierarchy.
- File drop zone is restyled while preserving the existing native file input and its click target.
- Audience selection dialog receives a light glass backdrop and responsive option cards.
- Primary actions, refresh and sign-out controls receive consistent visual treatment.
- Mobile layout, reduced-motion behavior and no-backdrop-filter fallbacks are included.

Safety boundary for this phase:
- No HTML or JavaScript files changed.
- Firebase Authentication calls, email verification, Worker endpoints, request headers/bodies, upload limits, metadata, role checks and account state transitions remain in their existing implementation.
- No Firestore rules, Worker code, storage configuration, schema or environment settings changed.
- Browser-level auth/upload regression tests remain pending and must be completed in Preview before merge/deploy.


## 17. Audience welcome refinement

The audience selection dialog now has a clearer welcome identity:
- Added a compact A5–K68 brand signature and the localized motto “Tri thức. Chạm là hiểu.”
- Added a subtle editorial divider and ambient blue light.
- Reworked Student and Guest choice cards with stronger visual separation, monogram tiles, and a quiet directional affordance.
- Improved keyboard focus, narrow-screen layout, reduced-motion behavior and no-backdrop-filter fallback.
- Added the motto to Vietnamese, English and Simplified Chinese locale dictionaries.

Only the homepage HTML, locale dictionaries and visual CSS were changed for this refinement. No authentication, audience-selection event handling, backend or storage behavior was modified.


## 18. Phase 5 implementation notes

Responsive and accessibility polish was added as a final CSS-only layer:
- Corrected mobile bottom-dock safe-area spacing so the home-indicator inset is applied once.
- Allowed long global navigation labels to wrap cleanly on narrow phones.
- Added bottom clearance so the fixed dock does not cover the end of homepage content.
- Standardized comfortable mobile tap heights for primary controls and filters.
- Added visible keyboard-focus rings across navigation, bookshelf, catalog, account and modal actions.
- Improved small-screen audience-dialog scrolling and retained a viewport-height fallback.
- Expanded reduced-motion support to suppress non-essential transitions and animations.
- Added a stronger solid-surface fallback for browsers without backdrop-filter.

No HTML, JavaScript, authentication, Worker, Firestore, database, storage, upload or media-player files were changed in Phase 5. Visual validation on actual devices and full end-to-end regression remain manual Preview tasks.
