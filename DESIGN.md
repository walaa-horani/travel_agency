# Design System: AeroMind — AI Travel & Flight Booking Agent

## 1. Visual Theme & Atmosphere

A high-density, cockpit-inspired interface with fluid motion and confident asymmetric layouts. The atmosphere is clinical yet electric — like the control panel of a next-generation spacecraft. Dark surfaces dominate, punctuated by singular neon-cyan accents that guide attention without overwhelming. Variance is moderate (6/10) with deliberate asymmetry in hero sections. Motion is fluid and purposeful (7/10) — spring-physics micro-interactions on every interactive element, staggered cascade reveals for lists, and perpetual pulse states on active components.

## 2. Color Palette & Roles

- **Canvas Black** (#0A0A0F) — Primary background surface. Deep, absolute dark. Never pure black.
- **Surface** (#13131F) — Cards, containers, elevated panels. Slightly lifted from canvas.
- **Charcoal** (#1E1E2E) — Hover states, secondary elevated surfaces, active nav items.
- **Off-White** (#F0F0F5) — Primary text, headlines, critical information.
- **Muted Steel** (#8B8B9E) — Secondary text, descriptions, metadata, timestamps.
- **Neon Cyan** (#00E5FF) — Single accent color. CTAs, active states, focus rings, price highlights, status indicators. Saturation ~87% — the only high-energy color in the palette.
- **Electric Blue** (#2979FF) — Secondary accent for charts, links, and differentiation when cyan would compete.
- **Destructive Red** (#FF5252) — Error states, cancellation actions, critical alerts.
- **Border Cyan** (rgba(0, 229, 255, 0.1)) — Structural borders, 1px dividers, card outlines.
- **Input Background** (rgba(0, 229, 255, 0.05)) — Form field backgrounds.

**Color Constraints:**
- Maximum 1 accent color (Neon Cyan). Electric Blue is used only for data visualization.
- No purple, no neon pink, no gradient text on large headers.
- No pure black (#000000) anywhere.

## 3. Typography Rules

- **Display / Headlines:** Geist Sans — Tracking tight (-0.02em), weight-driven hierarchy. H1: 2.25rem/3rem (36px/48px), H2: 1.5rem/2rem (24px/32px). Never screaming.
- **Body:** Geist Sans — Relaxed leading (1.6), max-width 65ch for readability. Base size: 1rem (16px). Minimum on mobile: 0.875rem (14px).
- **Mono:** Geist Mono — Flight numbers, prices, metadata, timestamps, booking IDs, seat counts. Always monospace for numerical data in high-density contexts.
- **Scale:** Headlines scale via `clamp()` for fluid responsiveness. Body remains stable.

**Banned Fonts:** Inter (strictly banned for premium contexts), generic serif fonts (Times New Roman, Georgia, Garamond), system defaults for headlines.

## 4. Component Stylings

### Buttons
- **Primary:** Flat Neon Cyan fill (#00E5FF), Canvas Black text. No outer glow. Tactile `translateY(-1px)` on active state. Border-radius: 0.5rem (8px).
- **Secondary / Ghost:** Transparent background, Cyan border (10% opacity), Off-White text. Hover fills with Charcoal.
- **Destructive:** Transparent background, Red border (20% opacity), Red text. Hover fills with Red/10%.
- **Sizes:** Default h-9 (36px), Large h-11 (44px) for CTAs. Minimum tap target: 44px.

### Cards
- Background: Surface (#13131F).
- Border: 1px solid Border Cyan (10% opacity).
- Border-radius: 0.75rem (12px) — generously rounded but not pill-shaped.
- Shadow: None. Elevation is communicated via border and background contrast only.
- Hover: Border opacity increases to 20%.

### Inputs / Forms
- Background: Input Background (Cyan 5% opacity) or Canvas Black.
- Border: 1px solid Border Cyan (10% opacity).
- Focus: Border transitions to Cyan 30% opacity, ring in Cyan.
- Labels: Always above the input. Never floating labels.
- Error text: Below input, in Destructive Red.

### Badges
- Outline style only. Border color matches text color at 20% opacity.
- Font: Mono for flight numbers, IDs. Sans for status labels.

### Loaders
- Skeleton shimmer matching exact layout dimensions. Background: Charcoal. Shimmer: Cyan at 10% opacity sweeping across.
- No generic circular spinners for content loading.

## 5. Layout Principles

- **Grid System:** CSS Grid for page architecture. No flexbox percentage math. No `calc()` hacks.
- **Containment:** Max-width 80rem (1280px) centered for primary content. Max-width 48rem (768px) for reading-heavy sections.
- **Single Column Collapse:** All multi-column layouts collapse to single column below 768px. No exceptions.
- **Spacing:** Vertical section gaps use `clamp(3rem, 8vw, 6rem)`. Internal padding: 1.5rem (24px) standard.
- **Full Height:** `min-h-[100dvh]` for full-viewport sections. Never `h-screen`.
- **No Overlapping:** Every element occupies its own clean spatial zone. No absolute-positioned content stacking over text.

### Hero Section Rules
- Asymmetric split layout (left-aligned or split-screen). Centered heroes are BANNED.
- Inline image typography: Small contextual visuals inline at type-height, rounded, acting as visual punctuation.
- Maximum one primary CTA. No secondary "Learn more" links.
- No filler text: "Scroll to explore", bouncing chevrons, scroll arrows are strictly BANNED.

### Feature Rows
- The generic "3 equal cards horizontally" layout is BANNED.
- Use 2-column zig-zag, asymmetric grids, or stacked single-column with strong vertical rhythm.

## 6. Motion & Interaction

- **Spring Physics Default:** `stiffness: 100, damping: 20` — premium, weighty feel. No linear easing for UI transitions.
- **Micro-interactions:** Every active component has a subtle infinite loop state or hover response.
- **Staggered Orchestration:** Lists never mount instantly. Use cascade delays (50ms per item) for waterfall reveals.
- **Performance:** Animate exclusively via `transform` and `opacity`. Never animate `top`, `left`, `width`, `height`.
- **Page Transitions:** Subtle fade + slight upward translate on route changes.

## 7. Responsive Rules

- **Mobile-First:** Base styles are mobile. Scale up via breakpoints.
- **Typography:** Headlines scale down via `clamp()`. Body never drops below 0.875rem (14px).
- **Navigation:** Desktop horizontal nav collapses to sheet-based mobile menu.
- **Images:** Inline typography images stack below headline on mobile.
- **Touch Targets:** All interactive elements minimum 44px.
- **No Horizontal Scroll:** Horizontal overflow on mobile is a critical failure.

## 8. Anti-Patterns (Banned)

- No emojis anywhere in the interface.
- No `Inter` font family.
- No generic serif fonts (Times New Roman, Georgia, Garamond, Palatino).
- No pure black (#000000).
- No neon/outer glow shadows on buttons or cards.
- No oversaturated accent colors beyond Neon Cyan.
- No excessive gradient text on large headers.
- No custom mouse cursors.
- No overlapping elements — clean spatial separation always.
- No 3-column equal card layouts.
- No generic placeholder names ("John Doe", "Acme Corp", "Nexus").
- No fake round numbers (99.99%, 50%, 10,000).
- No AI copywriting cliches ("Elevate", "Seamless", "Unleash", "Next-Gen", "Revolutionary").
- No filler UI text: "Scroll to explore", "Swipe down", scroll arrows, bouncing chevrons.
- No centered Hero sections.
- No broken Unsplash links — use picsum.photos or SVG placeholders.
