---
name: MyHouse OS Marketing Site
description: The utility-closet nameplate wall — a single-viewport proof panel of five system cards, anchored by an authored scan/field-fill signature interaction.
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
  chip-muted:
    backgroundColor: "{colors.linen}"
    textColor: "{colors.ink-soft}"
    rounded: "{rounded.pill}"
    padding: "0.3rem 0.7rem"
  panel-card:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.radius-l}"
    padding: "1.3rem"
  field-row:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.radius-s}"
    padding: "0.68rem 0.8rem"
---

# Design System: MyHouse OS Marketing Site

## Overview
**Creative North Star: "The Utility-Closet Nameplate Wall"**

This replaces the category-standard SaaS template (split hero, real product screenshot, feature row) that the prior `DESIGN.md` recorded — that direction, and its `.hero`/`.entry` mechanism rows and `.frame`/`.frame__screen` showcase mockups, do not exist in the shipped page and are retired as evidence of a world this build does not carry forward. What shipped instead (direction seed `7153971b84ac44f9`, position 7 of 7 in the resonance-ordered candidate list, raised with discipline borrowed from three declined catalog challengers) collapses the page to a single proof viewport: one `.panel` section pairs a headline and CTA with a five-card `.panel-cluster` — Systems, Costs & Receipts, Docs & Warranties, Maintenance, and Service — followed by a condensed Trust strip, Pricing, Final CTA, and Footer. Eight sections (hero, problem, four-entry mechanism, showcase, trust, pricing, final-cta) became these five; cutting page length was the explicit goal, and the shipped structure is the current one to document, not a waypoint to it.

The signature authored element is the Systems card's nameplate/scan-bracket illustration (`.appliance-label-art`): a water-heater tank rendered with a targeted nameplate and spark-colored viewfinder corner brackets, built to dramatize "AI reads the label" at the moment the card's fields fill in. This is a finished, reusable signature device, not a placeholder standing in for a product photo — it replaces a generic icon-in-a-box placeholder the retired `DESIGN.md` had explicitly flagged as unfinished. Motion is a single authored grammar: fade + rise reveal-on-scroll, which the Systems card's scan-sweep + staggered field-fill sequence is built from. No other scripted effects exist.

A hard product-positioning constraint governs this page and must not erode through future copy changes: MyHouse OS is the homeowner's own tool — AI does data entry and organizing on the homeowner's behalf — never an autonomous agent that watches, monitors, or acts independently. The Trust strip's "AI reduces effort, never control — it never hides what you own" states this directly; no future headline, card, or chip may contradict it.

**Key Characteristics:**
- One `.panel` viewport carrying headline, CTA, and a five-card system-area cluster, not a multi-section scroll story
- A reusable nameplate/scan-bracket signature illustration (`.appliance-label-art`) dramatizing the auto-capture mechanism, not a placeholder
- One committed moss-toned band (Trust, Final CTA) against a linen/white/paper neutral ground everywhere else
- Spark reserved for exactly two jobs: the primary CTA button and the Systems card's single AI-highlight moment (chip + scan-bracket accent)
- Mobile collapses the four secondary cards into a horizontal scroll-snap strip (`.panel-strip`, `display: contents` above 620px) rather than an all-vertical stack, so the cluster stays legible in the first viewport on a phone
- The Service card is deliberately muted (different background, no spark, "Coming soon" chip) because contractor-matching is real but unshipped

## Colors
The palette carries MyHouse OS's existing brand greens (moss, sage, spark) into a light neutral system: one moss band, one linen/white ground, one spark accent, plus muted text and status tones layered for contrast.

### Primary
- **Moss** (`#16240f`, `--moss`): the Trust and Final-CTA section backgrounds, and the default ink color on light ground (`--ink`, same hex).
- **Moss Soft** (`#1d3014`, `--moss-soft`): `em` emphasis color inside body copy on light ground.

### Secondary
- **Spark** (`#f3ea6b`, `--spark`): the single reserved accent. Used only for `.btn--primary` fills and the Systems card's AI-highlight moment — its `.chip--spark` ("AI reads it") and the scan-bracket SVG stroke color — never a section background or a general decorative fill.

### Tertiary
- **Sage** (`#bee1a5`, `--sage`) / **Sage Light** (`#d3ecbc`, `--sage-light`): secondary brand greens. Sage tints the scrollbar thumb and plan-card bullet dots; Sage Light fills the Systems card's photo tile behind the nameplate illustration.

### Neutral
- **Linen** (`#f5f8f0`, `--linen`): the page ground and the text color on Moss (`--on-moss`, same hex).
- **Linen Dim** (`#eef2e5`, `--linen-dim`): the muted Service card's background, and the fill for field-rows inside the Service, Maintenance, and Docs cards.
- **Paper** (`#ffffff`, `--paper`): the default panel-card and field-row surface, giving cards a lift without a shadow doing all the work.
- **Ink Muted** (`#51604a`, `--ink-muted`) / **Ink Soft** (`#55644d`, `--ink-soft`): secondary text on light ground (body paragraphs, captions, labels) — two closely related mid-tones used interchangeably across components; treat both as the "muted body text" register rather than a two-step scale.
- **On-Moss Muted** (`#b7c7a9`, `--on-moss-muted`) / **On-Moss Soft** (`#8a9c7c`, `--on-moss-soft`): the Moss-background equivalents, for subheads and secondary copy on the Trust strip.

### Status
- **Good** (`#2d5f37`) / **Good BG** (`#e1f0d5`), **Warn** (`#7a5c16`) / **Warn BG** (`#f7ecc9`), **Bad** (`#a4432f`) / **Bad BG** (`#f6dcd4`): status-chip tokens (`.chip--ok/--warn/--bad`), each a saturated text color paired with its own light tint background. Defined in `:root` for reuse; not currently placed on the shipped page, which uses `.chip--spark` and `.chip--muted` only.

### Named Rules
**The One Accent Rule.** Spark fills exactly two things on this page — the primary CTA button and the Systems card's "AI reads it" chip plus its scan-bracket SVG accent — and nothing else. A pricing-card bullet briefly drifted onto Spark and was corrected back to Sage/Moss; a new component reaching for Spark as a section background, card fill, or generic bullet/accent color is repeating that drift, not extending the system.

## Typography
**Display/Headline/Title/Body Font:** Geist (self-hosted, weight range 400–700, split into latin + latin-ext woff2 subsets), with a system-sans fallback stack. Carries every heading and every line of running copy.
**Mono Font:** Geist Mono (self-hosted, weight range 400–600), reserved for tabular figures only — dates, counts, costs — via the `.tnum` utility (`font-variant-numeric: tabular-nums`, `font-feature-settings: "tnum" 1`).

### Hierarchy
- **Display** (Geist 650, `clamp(2.6rem, 2rem + 2.6vw, 4.2rem)`, line-height 1.04, tracking −0.02em): the panel `<h1>` only.
- **Headline** (Geist 650, `clamp(2rem, 1.6rem + 1.6vw, 2.9rem)`, line-height 1.1, tracking −0.02em): every other section `<h2>` (Trust, Pricing, Final CTA).
- **Title** (Geist 600, 1.2rem, tracking −0.01em): reserved weight/size step; no `<h3>` currently appears on the shipped page.
- **Body** (Geist 400, 17px, line-height 1.55, max-width 62ch): default running copy.
- **Label** (Geist 500–600, 0.78–0.98rem): nav links, chips, buttons, panel-card labels, plan-card list items.
- **Mono/Tabular** (Geist Mono 400, tracking −0.02em, `white-space: nowrap`): every dollar, date, and count figure (`.tnum`) — the Systems card's field-row values, Maintenance's day counts, and plan-card figures.

## Layout
A single centered `.wrap` container at `max-width: 1180px` with fluid inline padding (`--side-pad`, `clamp(1.25rem, 1rem + 3vw, 4.5rem)`) is the only grid frame; no section introduces its own container width. Vertical rhythm between sections is one fluid token, `--section-pad` (`clamp(4rem, 3rem + 5vw, 7.5rem)`), applied as block padding on every `<section>`. The panel cluster is a CSS grid (`1.3fr 1fr 1fr`, named areas `systems/costs/docs` and `systems/maint/service`) that collapses to two columns at 960px and to the mobile scroll-strip pattern at 620px (see Components: Panel Cluster). The nav switches from inline links to a collapsible drawer at 860px.

## Elevation & Depth
Shadows are soft, diffuse lifts — never a hard-offset or neobrutalist block shadow.

**Shadow Vocabulary:**
- **Card** (`--shadow-card`, `0 20px 45px -28px rgba(22,36,15,.35)`): the Systems panel-card, plan cards (highlighted), the mobile nav drawer — the general-purpose ambient lift.
- **Tight** (`--shadow-tight`, `0 10px 22px -16px rgba(22,36,15,.3)`): the Service card (muted variant), default plan card, and primary-button hover state — a smaller-throw sibling of Card.
- **Nav** (`--shadow-nav`, `0 1px 0 rgba(22,36,15,.08)`): the sticky nav's hairline edge.
- **Inset hairline** (`inset 0 0 0 1px var(--rule)`): field-rows across the Systems, Docs, and Maintenance cards.

## Shapes
Three radii carry the system: `--radius-s` (8px, field-rows), `--radius-m` (14px, the Systems card's photo tile, chat bubbles), `--radius-l` (24px, all panel-cards, plan cards). Buttons and chips are fully pill-shaped (999px), the only place radius departs from the three-step scale. The chat bubble in the Costs card clips one corner to 4px (bottom-right for the user bubble, bottom-left for the AI bubble) as a speech-tail cue. Borders are 1px hairlines (`--rule` / `--rule-on-moss`) used as field-row insets and list dividers, never a heavier structural border.

## Components
Lead each component with what it does on the page, then its real anatomy.

**Primary Button (`.btn--primary`).** Spark fill, Moss text, pill radius, `--shadow-tight`. Hover lifts 1px and deepens to `--shadow-card`. A `--small` variant (0.6rem/1.1rem padding) serves the nav; a `--block` variant fills its container (plan-card CTAs).

**Ghost Button (`.btn--ghost`).** Transparent fill, 1px border at 22% ink opacity, Ink text. Hover brightens the border to Moss and lifts 1px. A `--on-moss` modifier swaps to on-Moss text and `--rule-on-moss` border for use on the Final-CTA section.

**Chip (`.chip`).** Small pill label, 0.78rem, 600-weight. Two variants ship: `--spark` (Spark fill, Moss text — "AI reads it," the Systems card's single AI-highlight moment) and `--muted` (Linen fill, Ink Soft text, inset hairline — "Coming soon" on the Service card). `--ok`/`--warn`/`--bad` status variants exist in CSS but are unplaced on the current page.

**Panel Cluster (`.panel-cluster`, `.panel-strip`).** The five-card proof grid: Systems is the large, left-spanning card; Costs & Receipts, Docs & Warranties, Maintenance, and Service sit in a `.panel-strip` that is `display: contents` at desktop/tablet widths (so the grid-template-areas placement applies directly to each card) and becomes a horizontal scroll-snap strip (`overflow-x: auto`, `scroll-snap-type: x mandatory`, cards at `flex: 0 0 76%`) at ≤620px. This pattern exists specifically because an all-vertical mobile stack failed the first-viewport contract (less than half the cluster visible on a 390×844 phone); it is the reusable answer for any future card-cluster that needs to survive a phone-width first viewport.

**Panel Card (`.panel-card`).** Paper background, `--radius-l`, `--shadow-card`, flex column with a `__head` (label + optional chip), body content, and a `__note` pinned to the bottom via `margin-top: auto`. The `--service` variant swaps to Linen-Dim background and `--shadow-tight` to read as visually secondary.

**Field Row (`.field-row`).** Label/value row: Paper background (or Linen-Dim inside the Service/Maintenance/Docs cards), `--radius-s`, inset hairline, value right-aligned and bolded, tabular values in `.tnum`.

**Nameplate / Scan-Bracket Illustration (`.appliance-label-art`).** The signature component: an inline SVG water-heater tank with a nameplate rendered as a bordered label block, framed by four spark-colored viewfinder corner brackets. Sits inside the Systems card's `.system-demo__photo` tile on a Sage-Light ground. A finished, reusable signature device for "AI reads a physical label," not a placeholder.

**Systems Card Signature Interaction (`.panel-card--systems`, `.system-demo`).** On first scroll into view (`html.js`-gated), a spark-tinted gradient sweeps down over the nameplate art (`scanSweep`, 0.7s), then each of the four field-rows fades/rises in with a brief spark-tinted background flash, staggered 0.08s apart (`fieldIn`). Fully static and complete without JS; respects `prefers-reduced-motion`.

**Chat Bubble (`.chat-bubble .bubble`).** Two-party message mockup inside the Costs & Receipts card. User bubble right-aligned in Moss, clipped bottom-right; AI bubble left-aligned in Linen Dim, clipped bottom-left. A `--compact` modifier reduces font size and padding for its panel-card context.

**Plan Card (`.plan-card`).** Pricing tiers: Paper background, `--radius-l`, `--shadow-tight` (or `--shadow-card` plus a 2px Moss outline for `--highlight`), a bulleted capability list (Sage dot, or Moss dot on the highlighted plan), and a full-width CTA button.

## Do's and Don'ts

### Do:
- **Do** keep Spark confined to the primary-button fill and the Systems card's "AI reads it" chip plus scan-bracket accent; every other surface is linen, white, or paper neutral.
- **Do** apply `.tnum` (Geist Mono, tabular numerals) to every dollar, date, and count figure — never set a number in Geist proportional figures.
- **Do** gate the reveal grammar and the Systems card's scan/field-fill sequence behind `html.js`, so no-JS visitors see fully static, fully visible content, and respect `prefers-reduced-motion` everywhere motion is authored.
- **Do** keep the four secondary panel-cards in `.panel-strip` so the mobile breakpoint can switch them to a horizontal scroll-snap strip without restructuring markup — this is the load-bearing fix for the first-viewport contract on phone widths.
- **Do** keep the Service card (or any future service-booking copy) labeled "Coming soon" with its muted, no-spark treatment until contractor-matching actually ships — it is a confirmed-unshipped feature, not a copy choice.

### Don't:
- **Don't** reintroduce the split-hero / real-product-screenshot / `.hero`, `.entry` mechanism-row, or `.frame`/`.frame__screen` showcase-mockup pattern the prior `DESIGN.md` recorded — that template was retired with this build and none of its markup or CSS ships.
- **Don't** add hard-offset, neobrutalist-style block shadows — every shadow in this system is a soft, diffuse ambient lift.
- **Don't** use glyph icon fonts or kicker/eyebrow labels above headlines; this build uses inline SVG icons only and no section carries a kicker.
- **Don't** let Spark spread past its two sanctioned uses onto other accents, bullets, or chips — a pricing-card bullet did this once and was corrected to Sage/Moss; treat a repeat as drift, not a new rule.
- **Don't** frame MyHouse OS or its AI as an autonomous agent that watches, monitors, or acts on the home independently in any headline, card, or chip copy — the product is the homeowner's own tool; AI does data entry and organizing on the homeowner's behalf, and the Trust strip states this as a direct constraint, not a stylistic preference.
