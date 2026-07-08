# Meta (Facebook) Ads Manager — as a State Machine

The entire Ads Manager **campaign-creation flow**, modelled as *one* XState v5
statechart spanning all three levels:

```
Campaign  ─▶  Ad set  ─▶  Ad  ─▶  Review & Publish
```

The point is to make Facebook's confusion **legible**: how one early choice (the
campaign **Objective**) silently rewrites every screen after it, how the
"Advantage+" toggles hide or reveal whole panels, and how the same idea (a
"goal") appears under three different names at three different levels.

### The objective dependency is *enforced*, not just described

The campaign Objective genuinely gates what comes later, and the machine makes
illegal combinations **literally unreachable**:

- **Conversion location** — the `CHOOSE_CONVERSION_LOCATION` edge is guarded by
  `locationAllowedForObjective`, driven by the real `LOCATIONS_BY_OBJECTIVE`
  table. e.g. *Instant forms* only exists under **Leads**; *Website + app* only
  under **Sales**; **App promotion** has no choice at all (forced to App);
  **Awareness** has no conversion-location step.
- **Performance goal** — the `SET_PERFORMANCE_GOAL` edge is guarded by
  `goalAllowed`, driven by `goalsFor(objective, location)`. e.g. `VALUE` only
  under Sales/App; `VISIT_INSTAGRAM_PROFILE` only under Traffic→Instagram (a real
  Graph API v25.0 enum, verified on the live account); `PAGE_LIKES` only under
  Engagement→Facebook Page.
- **Bid strategy** — ROAS (`LOWEST_COST_WITH_MIN_ROAS`) is rejected unless the
  performance goal is `VALUE` (`bidStrategyAllowed`).
- **Special Ad Category** — declaring Credit/Employment/Housing/Social-issues
  routes the manual audience into a **restricted** state (no detailed targeting,
  no Lookalikes, age/gender locked).
- **Buying type** — Reservation takes a different branch (`reservationDelivery`:
  fixed CPM, reach-only, frequency cap, accelerated delivery).
- **Advantage+ Shopping (ASC)** — a Sales-only campaign type (`ascAdSet`): one
  automated ad set, Advantage+ audience & placements forced, Conversions/Value
  optimisation, catalog + pixel + existing-customer budget split.
- **Conversion event** — the 17 real standard pixel events (Purchase, Lead,
  Initiate checkout, …), offered only at the dataset step.
- **Attribution window** — gated by the performance goal (`attributionAllowed`):
  view-through windows only for conversion/value goals; click-only windows for
  click goals; no attribution at all for reach/awareness.
- **Delivery type** — accelerated pacing gated to Reservation (`acceleratedAllowed`).
- **Frequency cap** — gated to Awareness/Reach & Reservation (`frequencyCapAvailable`).
- **Call-to-action** — gated by conversion location (`ctaAllowed`): Call Now needs
  Calls, WhatsApp Message needs WhatsApp, Like Page needs the Facebook Page
  location, Install App needs the App location, etc.
- **Catalog** — Collection format / Catalog creative source route through a
  required `catalog` step (`needsCatalog`).
- **Dynamic creative**, **A/B test variable**, **campaign spending limit**,
  **ad destination type** are all modelled too.

This is verified by an automated gating suite (**54 assertions across two test
runs, all passing**) that checks legal picks are accepted and illegal ones
rejected across every objective, plus full end-to-end publish paths for Auction,
Advantage+ Shopping and Reservation campaigns. In the live inspector the same
rules show up as **buttons that dim** the moment they become invalid for the
objective / location / goal you chose.

Everything is grounded in the **real Graph API v25.0** enum values
(`OUTCOME_TRAFFIC`, `LOWEST_COST_WITHOUT_CAP`, real `call_to_action_type` and
`optimization_goal` lists, real placement positions), verified against the live
ad account in `.env`.

> **Why XState v5 and not v6?** As of this build, `xstate@6` only exists as an
> **alpha** (`6.0.0-alpha.14`); the stable `latest` is `5.32.2`. The Stately
> visualiser (editor, VS Code extension, and the `@statelyai/inspect` live
> inspector) targets **v5**, so we use v5 for reliable visualisation.

---

## The machine

Everything lives in **[`src/adsManagerMachine.ts`](src/adsManagerMachine.ts)** —
a single, pure, side-effect-free statechart. That's the artifact to open in the
visualiser.

### Three ways to visualise it

1. **Stately VS Code extension** (easiest, static)
   Install *Stately: XState VSCode* → open `src/adsManagerMachine.ts` → click the
   **"Open Visual Editor"** CodeLens above `adsManagerMachine`. You get the full
   graph with every state, guard and `description`.

2. **stately.ai/editor** (browser, static)
   Go to <https://stately.ai/editor>, create a machine, and paste the contents of
   `src/adsManagerMachine.ts` (or import the repo from GitHub). The `description`
   fields render as annotations on the nodes.

3. **Live inspector** (`@statelyai/inspect`, interactive)
   ```bash
   npm install
   npm run dev
   ```
   Two tabs open: a little **control panel** (click through the flow) and the
   **Stately inspector** (watch the graph light up transition-by-transition). The
   control-panel buttons that the current step can't accept are dimmed, so you
   can *feel* the conditional gating.

---

## How it's structured (and where the confusion is)

### Level 1 — Campaign
- `buyingType` — Auction vs Reservation
- `objective` — **6 explicit sibling states** (`objectiveAwareness` …
  `objectiveSales`). Modelled as a hard fork on purpose: *this single click is the
  root of nearly all downstream complexity.*
- `specialAdCategory` — the legal declaration that silently disables detailed
  targeting, Lookalikes and narrows age/gender/location.
- `campaignDetails` → **Advantage campaign budget** toggle. When ON, budget +
  bid strategy live on the **campaign** (`campaignBudget`) and *vanish from the
  ad set*. That disappearing-budget-field is a top source of confusion — here
  it's an explicit guarded branch (`budgetOnCampaign` vs `budgetOnAdSet`).

### Level 2 — Ad set (the worst offender)
- `conversionLocation` — "Where do you want to drive results?" The valid choices
  are a pure function of the objective (see the `isTraffic` / `isSales` / … guards
  and each state's `description`).
- `dataset` — pixel + conversion event, but **only** for Website/App locations
  (guard `needsPixel`).
- `optimizationAndDelivery` — **Performance goal** (`optimization_goal`), bid
  strategy, billing event, attribution window.
- `budgetAndSchedule` — appears **only** when Advantage campaign budget is OFF;
  day-parting appears **only** with a Lifetime budget (guard `lifetimeBudget`).
- `audienceAndPlacements` — a **parallel** state (two regions configured at once):
  - **audience**: Advantage+ audience *(Meta decides)* vs Original audiences
    *(you decide)* — toggling reshapes the whole panel.
  - **placements**: Advantage+ *(automatic)* vs Manual *(devices, platforms,
    per-surface positions)*.

### Level 3 — Ad
- `identity` (Page + Instagram, partnership toggle) → `format`
  (single / carousel / collection) → `creative` (media, copy, **Advantage+
  creative enhancements**) → `destinationAndCta` (URL, UTMs, CTA button) →
  `tracking` (website / app / offline events).

### Review & Publish
`reviewAndPublish` → `PUBLISH` → `published` (final), or `SAVE_DRAFT` → `draft`.

---

## Files

| File | What |
|------|------|
| `src/adsManagerMachine.ts` | **The statechart** — the deliverable. Pure XState v5. |
| `src/App.tsx` | Live driver UI + wires up the Stately inspector. |
| `src/main.tsx`, `index.html` | React entry point. |
| `vite.config.ts`, `tsconfig.json` | Tooling. |

## Notes
- The machine is **pure** — no network calls — so it visualises cleanly. The
  `.env` credentials were used only to *verify* the enum values against the live
  account (`act_1179878099982251`, "Vintage Werbekonto", CHF); they aren't read
  at runtime.
- `context` holds **every** setting the UI can carry (see `AdsManagerContext`),
  so the model is comprehensive even where a value is free-form (budget amount,
  ad copy) rather than a discrete state.
