---
name: MyHouse OS Marketing Site
description: The category-standard SaaS landing page, executed at a Linear/Stripe craft bar, carrying MyHouse OS's existing brand palette.
colors:
  moss: "#16240f"
  moss-soft: "#1d3014"
  linen: "#f5f8f0"
  linen-dim: "#eef2e5"
  paper: "#ffffff"
  sage: "#bee1a5"
  sage-light: "#d3ecbc"
  spark: "#f3ea6b"
  ink: "#16240f"
  ink-muted: "#51604a"
  ink-soft: "#55644d"
  on-moss: "#f5f8f0"
  on-moss-muted: "#b7c7a9"
  on-moss-soft: "#8a9c7c"
  good: "#2d5f37"
  good-bg: "#e1f0d5"
  warn: "#7a5c16"
  warn-bg: "#f7ecc9"
  bad: "#a4432f"
  bad-bg: "#f6dcd4"
typography:
  display:
    fontFamily: "Geist, 'Segoe UI', ui-sans-serif, system-ui, -apple-system, sans-serif"
    fontSize: "clamp(2.6rem, 2rem + 2.6vw, 4.2rem)"
    fontWeight: 650
    lineHeight: 1.04
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Geist, 'Segoe UI', ui-sans-serif, system-ui, -apple-system, sans-serif"
    fontSize: "clamp(2rem, 1.6rem + 1.6vw, 2.9rem)"
    fontWeight: 650
    lineHeight: 1.1
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Geist, 'Segoe UI', ui-sans-serif, system-ui, -apple-system, sans-serif"
    fontSize: "1.2rem"
    fontWeight: 600
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Geist, 'Segoe UI', ui-sans-serif, system-ui, -apple-system, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.55
  label-mono:
    fontFamily: "'Geist Mono', ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "inherit"
    fontWeight: 400
    letterSpacing: "-0.02em"
rounded:
  radius-s: "8px"
  radius-m: "14px"
  radius-l: "24px"
  pill: "999px"
spacing:
  section-pad: "clamp(4rem, 3rem + 5vw, 7.5rem)"
  side-pad: "clamp(1.25rem, 1rem + 3vw, 4.5rem)"
components:
  btn-primary:
    backgroundColor: "{colors.spark}"
    textColor: "{colors.moss}"
    rounded: "{rounded.pill}"
    padding: "0.85rem 1.5rem"
  btn-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "0.85rem 1.5rem"
  btn-small:
    padding: "0.6rem 1.1rem"
  chip-spark:
    backgroundColor: "{colors.spark}"
    textColor: "{colors.moss}"
    rounded: "{rounded.pill}"
    padding: "0.3rem 0.7rem"
  chip-status:
    rounded: "{rounded.pill}"
    padding: "0.3rem 0.7rem"
  plan-card:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.radius-l}"
    padding: "1.8rem"
---

# Design System: MyHouse OS Marketing Site

## Overview
**Creative North Star: "The category standard, at a Linear/Stripe craft bar"**

This build is not a bespoke visual world. It went through impeccable's direction-roll process twice — offered bespoke alternatives ("Self-Filing Manual," "Yard-Sale Tags") on each pass — and the user explicitly chose the canon option: the conventional SaaS template (centered nav, split hero, feature rows, device-frame product mockups, two-column pricing), executed with named craft references of Linear and Stripe rather than reached for by default. The retired prior system ("The Home Ledger" — a cloth-bound ledger book with ink-stamp badges) is evidence of a world this build does not carry forward; nothing from it survives except the underlying brand color tokens (moss/sage/spark/linen), which are durable cross-platform brand commitments confirmed in PRODUCT.md, not an aesthetic choice this build made.

The page commits its one accent color hard: a single full-bleed moss-toned band carries the hero, trust, and final-CTA sections at page scale, and Lichen Spark appears only on primary buttons and as the "Captured by AI" / capture-moment highlight — never as a general-purpose fill. Everything else is linen, white, or paper-neutral ground. Motion is a single authored grammar (fade + rise reveal-on-scroll) plus the hero's one signature interaction, not a library of scripted effects.

**Key Characteristics:**
- A category-standard SaaS layout (split hero, device-frame mockups, two-column pricing), not a bespoke world, chosen deliberately over rolled alternatives
- One committed moss-toned band (hero, trust, final-CTA) against a linen/white/paper neutral ground everywhere else
- Spark reserved for exactly two jobs: primary-button fills and "Captured by AI" / capture-state highlights
- A self-hosted Geist / Geist Mono type system set to hit a named Linear/Stripe register, not a system-font default
- One motion grammar (fade + rise reveal) plus the hero capture-card's scan/field-fill sequence, both gated behind `html.js` so no-JS visitors see static, fully-visible content

## Colors
The palette carries MyHouse OS's existing brand greens (moss, sage, spark) into a conventional light-SaaS neutral system: one moss band, one linen/white ground, one spark accent, plus muted text and status tones layered for contrast.

### Primary
- **Moss** (`#16240f`, `--moss`): the committed dark band — hero, trust, and final-CTA section backgrounds — and the default ink color on light ground (`--ink`, same hex).
- **Moss Soft** (`#1d3014`, `--moss-soft`): the lower stop of the hero's background gradient, and `em` emphasis color inside body copy on light ground.

### Secondary
- **Spark** (`#f3ea6b`, `--spark`): the single reserved accent. Used only for `.btn--primary` fills and `.chip--spark` ("Captured by AI" and capture-highlight moments) — never a section background or a decorative fill.

### Tertiary
- **Sage** (`#bee1a5`, `--sage`) / **Sage Light** (`#d3ecbc`, `--sage-light`): secondary brand greens. Sage tints the scrollbar thumb and plan-card bullet dots; Sage Light fills the capture-card and receipt-scan photo-placeholder tiles and the hero's user-side chat bubble.

### Neutral
- **Linen** (`#f5f8f0`, `--linen`): the page ground and the text color on Moss (`--on-moss`, same hex).
- **Linen Dim** (`#eef2e5`, `--linen-dim`): the mechanism section's alternating background, and the fill for mini-cards, doc-cards, and AI-side chat bubbles inside device-frame mockups.
- **Paper** (`#ffffff`, `--paper`): card and frame-screen surfaces sitting on Linen, giving them a lift without a shadow doing all the work.
- **Ink Muted** (`#51604a`, `--ink-muted`) / **Ink Soft** (`#55644d`, `--ink-soft`): secondary text on light ground (body paragraphs, captions, labels) — two closely related mid-tones rather than one, used interchangeably across components built at different times; treat both as the "muted body text" register rather than a two-step scale.
- **On-Moss Muted** (`#b7c7a9`, `--on-moss-muted`) / **On-Moss Soft** (`#8a9c7c`, `--on-moss-soft`): the Moss-background equivalents, for subheads and secondary copy on dark sections.

### Status
- **Good** (`#2d5f37`) / **Good BG** (`#e1f0d5`), **Warn** (`#7a5c16`) / **Warn BG** (`#f7ecc9`), **Bad** (`#a4432f`) / **Bad BG** (`#f6dcd4`): warranty/maintenance status chips (`.chip--ok/--warn/--bad`), each a saturated text color paired with its own light tint background, never the inverse.

### Named Rules
**The One Accent Rule.** Spark fills exactly two things on this page — the primary CTA button and the "Captured by AI" chip/highlight — and nothing else. A new component reaching for Spark as a section background, card fill, or generic decoration is working outside this system, not extending it.

## Typography
**Display/Headline/Title/Body Font:** Geist (self-hosted, weight range 400–700, split into latin + latin-ext woff2 subsets), with a system-sans fallback stack. Carries every heading and every line of running copy — this is a deliberate choice to hit the named Linear/Stripe register, not an unreviewed default, and is a documented, accepted exception to generally avoiding an overused web font (`.impeccable/config.json`).
**Mono Font:** Geist Mono (self-hosted, weight range 400–600), reserved for tabular figures only — dates, counts, costs, specs — via the `.tnum` utility (`font-variant-numeric: tabular-nums`, `font-feature-settings: "tnum" 1`).

### Hierarchy
- **Display** (Geist 650, `clamp(2.6rem, 2rem + 2.6vw, 4.2rem)`, line-height 1.04, tracking −0.02em): the hero `<h1>` only.
- **Headline** (Geist 650, `clamp(2rem, 1.6rem + 1.6vw, 2.9rem)`, line-height 1.1, tracking −0.02em): every section `<h2>`.
- **Title** (Geist 600, 1.2rem, tracking −0.01em): mechanism-entry `<h3>`s.
- **Body** (Geist 400, 17px, line-height 1.55, max-width 62ch): default running copy.
- **Label** (Geist 500–600, 0.78–0.98rem): nav links, chips, buttons, plan-card list items.
- **Mono/Tabular** (Geist Mono 400, tracking −0.02em, `white-space: nowrap`): every dollar, date, count, and spec figure (`.tnum`) — the field-row values in the capture card, pricing figures, mini-app stats.

## Layout
A single centered `.wrap` container at `max-width: 1180px` with fluid inline padding (`--side-pad`, `clamp(1.25rem, 1rem + 3vw, 4.5rem)`) is the only grid frame; no section introduces its own container width. Vertical rhythm between sections is one fluid token, `--section-pad` (`clamp(4rem, 3rem + 5vw, 7.5rem)`), applied as block padding on every `<section>`. Two-column layouts (hero, problem, mechanism entries) collapse to one column at 860px (hero) or 760px (problem, mechanism, pricing, showcase spreads); the showcase's wide frame and two half-width frames collapse to a single column at 760px. The nav switches from inline links to a collapsible drawer at 860px.

## Elevation & Depth
Shadows are soft, diffuse lifts — never a hard-offset or neobrutalist block shadow; that device was explicitly retired with the prior world and is not revived here.

**Shadow Vocabulary:**
- **Card** (`--shadow-card`, `0 20px 45px -28px rgba(22,36,15,.35)`): plan cards, scatter cards, entry-art panels, showcase frame screens, the mobile nav drawer — the general-purpose ambient lift.
- **Tight** (`--shadow-tight`, `0 10px 22px -16px rgba(22,36,15,.3)`): the default plan card and primary-button hover state — a smaller-throw sibling of Card.
- **Nav** (`--shadow-nav`, `0 1px 0 rgba(22,36,15,.08)`): the sticky nav's hairline edge.
- **Capture-card** (`0 30px 60px -24px rgba(0,0,0,.45)`): the hero's signature component only, a deeper neutral-black shadow distinct from the moss-tinted vocabulary used everywhere else, giving the floating card more separation from the moss hero band behind it.
- **Inset hairline** (`inset 0 0 0 1px var(--rule)`): field-rows inside the capture card and receipt-scan mockup.

## Shapes
Three radii carry the system: `--radius-s` (8px, buttons' internal controls and field-rows), `--radius-m` (14px, mini-cards, doc-cards, chat bubbles, receipt-scan photo tile), `--radius-l` (24px, plan cards, entry-art panels, showcase frame chrome, the capture card). Buttons and chips are fully pill-shaped (999px), the only place radius departs from the three-step scale. Chat bubbles clip one corner to 4px (bottom-right for the user bubble, bottom-left for the AI bubble) as a speech-tail cue. Borders are 1px hairlines (`--rule` / `--rule-on-moss`) used as list dividers and card edges, never a heavier structural border.

## Components
Lead each component with what it does on the page, then its real anatomy.

**Primary Button (`.btn--primary`).** Spark fill, Moss text, pill radius, `--shadow-tight`. Hover lifts 1px and deepens to `--shadow-card`. A `--small` variant (0.6rem/1.1rem padding) serves the nav; a `--block` variant fills its container (plan-card CTAs).

**Ghost Button (`.btn--ghost`).** Transparent fill, 1px border at 22% ink opacity, Ink text. Hover brightens the border to Moss and lifts 1px. A `--on-moss` modifier swaps to on-Moss text and `--rule-on-moss` border for use on dark sections (hero, final-CTA).

**Chip (`.chip`).** Small pill label, 0.78rem, 600-weight. Four variants: `--spark` (Spark fill, Moss text — "Captured by AI" only), `--ok`/`--warn`/`--bad` (status text on its matching tint background).

**Capture Card (`.capture-card`).** The signature interaction: a floating card in the hero showing a photo tile and four field-rows. On first scroll into view (`html.js` gated), a scan-sweep gradient animates down the photo tile, then each field-row fades/rises in sequence with a brief Spark-tinted flash as it "fills," dramatizing the product's core auto-capture mechanism. Fully static and complete without JS. Respects `prefers-reduced-motion`.

**Entry / Mechanism Row (`.entry`, `.entry__art`).** Three alternating two-column rows (icon + heading + copy + "Captured by AI" chip, paired with a device-style art panel: a receipt-scan mini-mockup, a list of watch-rows with status chips, or a chat-bubble exchange). `--entry--reverse` flips the art panel to the left.

**Showcase Frame (`.frame`, `.frame__screen`).** Device-frame product mockups: a Paper `frame__screen` (`--radius-l`, `--shadow-card`) holding a recreated dashboard, docs grid, or chat exchange, captioned below in `--ink-soft` text (e.g. "MyHouse OS · Home dashboard, desktop web"). Nesting inside these frames (mini-cards, doc-cards, field-rows) is accepted as authentic device/app-UI chrome, not generic page-built-from-cards nesting (documented exception, `.impeccable/config.json`).

**Status Chip, Mini-Card, Doc-Card.** Supporting showcase-frame content: `.mini-card`/`.doc-card` are Linen-Dim tiles (`--radius-m`) holding labeled stat rows or a document icon, strictly inside a `.frame__screen` — not a general-purpose card component for the page body.

**Chat Bubble (`.chat-bubble .bubble`).** Two-party message mockup. User bubbles right-aligned in Moss (hero/entry context) or Sage Light, clipped bottom-right; AI bubbles left-aligned in Linen Dim with a hairline border, clipped bottom-left.

**Plan Card (`.plan-card`).** Pricing tiers: Paper background, `--radius-l`, `--shadow-tight` (or `--shadow-card` plus a 2px Moss outline for `--highlight`), a bulleted capability list (Sage dot, or Spark dot on the highlighted plan), and a full-width CTA button.

## Do's and Don'ts

### Do:
- **Do** keep Spark confined to primary-button fills and "Captured by AI" / capture-highlight moments; every other surface is linen, white, or paper neutral.
- **Do** apply `.tnum` (Geist Mono, tabular numerals) to every dollar, date, count, and spec figure — never set a number in Geist proportional figures.
- **Do** gate the reveal grammar and the capture-card's scan/field-fill sequence behind `html.js`, so no-JS visitors see fully static, fully visible content, and respect `prefers-reduced-motion` everywhere motion is authored.
- **Do** treat the device-frame showcase mockups (mini-app, docs-grid, chat) as authentic product-UI chrome that may nest cards inside cards — that nesting is accepted craft, not drift to flatten.

### Don't:
- **Don't** reintroduce ink-stamp/stamp-badge motifs, ledger-table row styling, the `feTurbulence` grain filter, or Special Elite/Arvo/Archivo type, or "ledger" copy — that world was explicitly retired with this build, not merely unused.
- **Don't** add hard-offset, neobrutalist-style block shadows — every shadow in this system is a soft, diffuse ambient lift, and that distinction survived the prior world's retirement unchanged.
- **Don't** use glyph icon fonts or kicker/eyebrow labels above headlines; this build uses inline SVG icons only and no section carries a kicker.
- **Don't** treat the `.capture-card__photo` / `.receipt-scan__photo` icon-in-colored-box tiles as a finished pattern to replicate elsewhere — they are a known placeholder standing in for a real product photo, carried as a build limitation, not a sanctioned "icon tile" component.
- **Don't** promote cost/reports/systems-list content back into headline material — PRODUCT.md's positioning decision keeps that content as supporting proof (showcase, trust section), not the page's leading claim.
