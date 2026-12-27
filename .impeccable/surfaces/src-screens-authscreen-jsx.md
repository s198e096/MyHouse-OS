---
version: 1
slug: "src-screens-authscreen-jsx"
primary_target: "src/screens/AuthScreen.jsx"
related_targets: ["src/screens/ResetPasswordScreen.jsx"]
---

# Surface Brief: Web — Sign in / Create account / Reset password

**Scope:** Second screen migrated off the legacy `.app-shell` phone-card onto the desktop-first web redesign, following HomeScreen. Replaces the mobile-stretched layout a desktop visitor saw before authenticating.
**Mode:** Operate.
**Audience:** Same homeowner as Home, arriving pre-authentication (no account content yet, so no tab rail applies).
**Job:** Sign in, create an account, or request a password reset, in one unmistakable action.
**Proof:** The real AuthScreen/ResetPasswordScreen forms and Supabase auth calls, unchanged — only the surrounding shell and the forms' own presentation changed.
**Constraints:** Brand name and core palette (Deep Moss / Linen / Lichen Spark) binding, inherited from the established Home Binder world (see `src/screens/HomeScreen.jsx` surface brief) rather than re-derived. Stack stays React + Vite + Tailwind. No application logic touched (`handleSubmit`, Supabase calls, validation all unchanged) — this was a presentation-only migration.

## Direction contract

**THESIS:** The nav rail flattens to a thin Deep Moss header bar carrying just the wordmark, since there's nothing to navigate before sign-in; the Linen page below centers a plain-bordered white card holding the form. Refuses the inherited legacy mobile phone-card (max-width 400px centered on desktop) as a baseline.

**OWN-WORLD:** Inherited unchanged from the Home Binder world: Deep Moss (#16240F), Linen (#F5F8F0), Lichen Spark (#F3EA6B), system/workhorse sans. No new palette, type system, or material introduced. Correction from the first build: the card does not carry a colored left edge — the design hook flagged that as a side-tab accent border (craft-floor's refuse list), and checking the actual shipped code showed the real signature move is the nav rail's small pill-shaped tab-chip (`.web-rail-chip`), not a colored card border; plain cards elsewhere (`.binder-section`) use a full neutral `1px solid #E0E8D3` border. `.auth-card` now matches that real precedent instead of an invented variant.

**STORY:** The visitor lands on a page that already reads as "this is MyHouse OS," not a generic auth form; signs in (or creates an account, or resets a password) through one card whose only job is that task.

**FIRST VIEWPORT:** 1440px desktop. A 64px Deep Moss header spans full width carrying the plain wordmark (reusing `.web-rail-brand`'s exact treatment). Below, on Linen, a centered white card (max-width 400px, plain 1px neutral border matching `.binder-section`) holds the active form: title, subtitle, labeled inputs, primary action, and the mode-switch link. Responsive down to mobile via the same `.auth-shell`/`.auth-card` flex-and-clamp rules `.web-shell` already uses, not a separate breakpoint system.

**FORM:** Dealt structure 1 of 3 ("Flattened Rail Header"), chosen by the user from the decision page over the lead ("Cover-Form Binder") and the other dealt option ("Binder Floating Page"). seed:deaa21444e692f02

**FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"

## Open decisions

- Sub-480px mobile behavior was reasoned from `.web-shell`'s existing responsive pattern (flex/clamp, no hard breakpoint) rather than independently verified in a real narrow viewport in this session — worth a quick visual check on an actual phone-width browser before considering this screen fully closed out.
