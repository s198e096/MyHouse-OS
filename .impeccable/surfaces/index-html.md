---
version: 1
slug: "index-html"
primary_target: "index.html"
related_targets: []
---

Scope: Full redesign (replacement visual world + repositioning) of the MyHouse OS marketing landing page. Repositions from "centralizing AI record" to "the AI tool that centralizes your home's systems and finances" — AI does the data entry/organizing (auto-fill systems, sort expenses, file docs/warranties/manuals, schedule maintenance) for the homeowner. Explicitly NOT framed as an autonomous multi-agent that watches/acts on its own — user rejected that framing directly. Also fixes the prior page's "too much scrolling" complaint by collapsing the hero + 4-entry mechanism section + showcase into one compact first-viewport card cluster.
Mode: Persuade.
Audience: Prospective homeowners deciding whether to try MyHouse OS; same single-homeowner audience as the product (PRODUCT.md Users).
Job: Leave believing "AI centralizes my house's systems and finances for me" and take one action (get started free / see it work).
Proof: Four live nameplate-style demo cards in the first viewport, each showing AI doing one concrete job for the homeowner: auto-filling a system record, auto-sorting a logged expense, auto-filing a document/warranty, auto-scheduling a maintenance task. A fifth card names service/contractor-matching honestly as "coming soon" — confirmed not yet shipped (`mobile/src/screens/HomeScreen.js` has a live "Request service — coming soon" modal naming exactly this).
Constraints: Preserve the MyHouse OS name and existing brand palette (moss `#16240f`, sage `#bee1a5`/`#d3ecbc`, spark `#f3ea6b`, linen `#f5f8f0`) and Geist/Geist Mono typography per PRODUCT.md Brand Commitments. No invented pricing, testimonials, or benchmarks (none on hand). Copy must never frame AI as an autonomous agent "watching" or acting independently — it reads as a tool the homeowner uses, with AI doing the data entry/organizing on their behalf. Service/contractor-matching must always be labeled "coming soon," never presented as live. The prior split-hero/4-entry-mechanism/showcase build (documented in the current `marketing/DESIGN.md`) is retired evidence for this positioning, not a baseline to polish.

## Direction contract

- **THESIS:** MyHouse OS is the AI tool that centralizes a home's systems and finances — AI fills in systems, sorts expenses, files documents, and schedules maintenance — refusing both the old "record that sits still" framing and the generic "autonomous AI agent dashboard" cliché the category defaults to.
- **OWN-WORLD:** A wall of nameplate-style cards (translated from a utility-closet label wall into software) carries the page's component language. Linen ground, moss ink, spark reserved for AI-filled moments and the primary CTA only; Geist/Geist Mono unchanged. Cards sit in an asymmetric cluster — one larger, several secondary — never a uniform equal-size feature grid.
- **STORY:** The visitor believes AI can centralize their house's systems and finances for them; sees it proven across four concrete jobs (systems, costs/receipts, docs/warranties, maintenance) in one compact view, with a fifth "service — coming soon" card named honestly; and takes one action (get started free / see it work).
- **FIRST VIEWPORT:** Short headline + one-line subcopy + primary CTA, paired with the nameplate-card cluster: 4 live pillar cards (asymmetric, not equal-sized) plus one smaller "Service — coming soon" card, each showing AI doing that specific job (an auto-filled field, an auto-sorted expense, an auto-filed document, an auto-scheduled task). This viewport replaces the old hero + separate mechanism section — it IS the mechanism proof, with no further scroll required to understand the product.
- **FORM:** Assigned grounded direction (position 7 of 7 grounded candidates, ordered by resonance: utility-closet nameplate wall), raised with: a calm/dormant card state for "nothing due right now" (donated by declined challenger dream-surreal-impossible-worlds-sleeping-city-fold), an asymmetric non-grid card arrangement (donated by declined challenger growth-metamorphosis-branching-ikebana-ma-arrangement), and a brief resolve-into-focus reveal when a card's AI-filled content lands (donated by declined challenger signals-instruments-darkroom-safelight-bay). seed:7153971b84ac44f9. Craft bar: Linear, Stripe (carried forward from the prior build, user-named).
- **FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"

## Open decisions

- Exact copy/data for each of the 4 pillar cards + the service card — author at build time, label any synthetic example data.
- Whether pricing/trust content from the prior build is kept (condensed) or cut further — resolve during build in service of the "shorter page" goal.
