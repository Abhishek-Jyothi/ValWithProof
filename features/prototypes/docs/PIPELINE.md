# How a startup idea becomes a prototype

Worked end to end on one real input. Every number and string below is copied from
`examples/output/vet-booking.spec.json`, which `npm run demo` regenerates.

## Input

```json
{
  "idea": "A platform where pet owners can book veterinarians online.",
  "problem": "Pet owners call five clinics before finding one with an open slot, and no one has the pet history.",
  "industry": "Veterinary healthcare",
  "users": ["Pet owner", "Veterinarian", "Clinic admin"],
  "platform": ["web", "mobile"],
  "businessModel": "commission",
  "coreFeatures": ["appointment booking", "video consultation", "pet medical history", "payments", "reviews", "chat"]
}
```

## Stage 1 — Normalize

`Normalizer` turns loose text into facts the rest of the pipeline can match on. Nothing is invented;
anything unresolved becomes a warning instead of a guess.

| Signal | Resolved to | How |
| --- | --- | --- |
| `industry` | `healthcare` (confidence 1.0, source `declared`) | `"veterinary"` is a whole-word hit in the healthcare lexicon |
| `users` | Pet Owner (consumer), Veterinarian (provider), Clinic Admin (organisation), Admin (internal, synthetic) | persona-role lexicon; an operator persona is always added |
| `platform` | `{ web, mobile, responsive: true, primary: 'web' }` | platform lexicon |
| `businessModel` | `commission` | business-model lexicon |
| `coreFeatures` | `booking, video-calls, medical-records, payments, reviews-ratings, chat` | alias resolution in `FeatureRegistry` |
| implied | `payouts, order-management` (commission), `authentication` (multi-persona), `notifications` | `implications.json` + dependency expansion |
| `productName` | `PetKit` | no name given, so one is minted deterministically and flagged |
| `buildId` | `f9zk2b1`-style hash | stable across runs; use it as your cache key |

Matching is word-boundary aware with an optional plural, so `"farmers"` matches the term `farmer`
while `"ai"` never matches inside `email`.

## Stage 2 — Rules, pass one

The rule engine runs every rule whose condition holds, lowest priority first. Pass one exists only to
gather template votes. `industry.healthcare` (priority 100) votes `healthcare` with weight 120.

## Stage 3 — Template selection

Scoring across all 11 templates, then rule boosts:

| Template | Base score | Reasons | Rule boost | Total |
| --- | --- | --- | --- | --- |
| **healthcare** | 96 | industry, model, `booking`, `medical-records`, keywords `clinic`/`vet` | +120 | **216** |
| booking | 28 | model, `booking`, keywords `book`/`slot` | 0 | 28 |
| marketplace | 28 | model, `payouts`, `reviews-ratings` | 0 | 28 |

`healthcare` resolves against `base`, inheriting the ten baseline screens and adding its own
(`search`, `listing-detail`, `booking`, `my-bookings`, `records`, `provider-dashboard`, `availability`,
`privacy`) plus landing sections and dashboard widgets.

## Stage 4 — Rules, pass two

The template's `defaultFeatures` are merged into the context, then the same rules re-run against the
richer picture. Seventeen rules fire. The interesting ones:

```
theme.default                    theme set to "startup"
platform.responsive              tagged "responsive"; both breakpoints emitted
model.commission                 added payouts; injected FeeBreakdown into checkout
feature.onboarding.multipersona  injected RoleSelector into signup; added onboarding
feature.reviews.trust            added moderation queue; RatingSummary on provider dashboard
feature.chat.multiparty          ConversationList on messages; ContactCard on listing-detail
feature.payments.confirmation    added confirmation
feature.booking.healthcare       added intake-form; added the "appointment" flow
persona.internal.console         admin + users
persona.provider.dashboard       provider dashboard, sidebar entry, tagged "two-sided"
persona.doctor                   practice dashboard, records, availability
persona.patient                  my-bookings, health history
industry.healthcare              theme "calm"; clinical vocabulary; tagged "regulated"
industry.healthcare.veterinary   overrides vocabulary: Veterinarian / Pet owner / Pet; adds "pets"
```

Priority ordering matters here: `industry.healthcare.veterinary` (105) runs after
`industry.healthcare` (100), so the veterinary vocabulary wins. That single rule is why the
prototype says "Find Veterinarians" and "My pets" rather than "Find Practitioners".

## Stage 5 — Vocabulary and copy

Vocabulary is template defaults overlaid with rule output, resolved twice so nested tokens
(`"Become a {{vocab.provider}}"`) settle:

```
entity Appointment · provider Veterinarian · consumer Pet owner · subject Pet
mainAction "Book a vet visit" · catalogue "Veterinarians"
```

`CopyEngine` then fills the `copy.*` namespace from sentence banks, choosing an entry by hashing the
build id. Same idea, same headline; different idea, different headline; still no model call:

```
heroTitle    "Book a vet visit in a few taps"
ctaTitle     "Ready to Book a vet visit?"
problemLine  "Today: Pet owners call five clinics before finding one with an open slot…"
```

## Stage 6 — Screens

Descriptors are collected from the template, the feature map, the rules and the persona dashboards,
merged by id, then budgeted (26 kept; baseline screens, flow steps and founder-named features are
protected). Each surviving descriptor is composed:

```
archetype(list)          header: PageHeader · toolbar: Toolbar · main: List
  + blueprint(search)    toolbar → SearchBar · aside → FilterPanel · main → List with ratings
  + injections           NotificationBell → header   (feature: notifications)
  + interpolation        "Find {{vocab.providerPlural}}" → "Find Veterinarians"
```

Result, trimmed:

```json
{
  "id": "search",
  "title": "Find Veterinarians",
  "route": "/find",
  "shape": "list",
  "chrome": "app",
  "regionOrder": ["header", "toolbar", "aside", "main"],
  "mobileOrder": ["header", "toolbar", "main", "aside"],
  "regions": {
    "header": [
      { "type": "PageHeader", "props": { "title": "Find Veterinarians" } },
      { "type": "NotificationBell", "props": {}, "injectedBy": "feature:notifications" }
    ],
    "toolbar": [{ "type": "SearchBar", "props": { "placeholder": "Search Veterinarians" } }],
    "aside":   [{ "type": "FilterPanel", "props": { "groups": ["Category", "Price", "Rating", "Distance"] } }],
    "main":    [{ "type": "List", "props": { "rows": 6, "itemLabel": "Veterinarian", "showRating": true } }]
  },
  "meta": { "sources": ["template:healthcare"], "injections": ["NotificationBell->header (feature:notifications)"] }
}
```

## Stage 7 — Navigation, flows, sitemap, theme

- **Navigation** — primary: Find Veterinarians · My appointments · Book · Dashboard · My pets.
  Sidebar grouped by persona: *Veterinarian tools* (practice dashboard, availability), *Operations*,
  *Workspace*. Mobile collapses to four tabs plus More. A persona switcher is emitted because there
  is more than one persona, each with its own home route.
- **Flows** — five, with any step pointing at a missing screen dropped and logged:
  `appointment: landing → search → listing-detail → booking → intake-form → confirmation → my-bookings`
- **Sitemap** — public / access / application / operations, plus every route and the navigation edges.
- **Theme** — `calm`, compiled to CSS custom properties consumed identically by both renderers.

## Stage 8 — Output

```
spec.meta        buildId, template + why, personas, features + where each came from, vocabulary, copy, warnings
spec.theme       tokens + cssVariables + device profiles
spec.navigation  header, primary, secondary, sidebar, admin, footer, mobile, personaSwitcher
spec.screens     26 screens, each fully resolved
spec.flows       flows + dropped steps
spec.sitemap     tree, routes, edges, counts
spec.entities    Appointment, MedicalRecord, Pet, Patient, Practitioner, Payment, …
spec.trace       every stage and rule, in order, with its effects
spec.validation  { valid, errors, warnings }
```

Total time: single-digit milliseconds, no network, no model.

## What the founder sees

`spec.trace` is the point of the whole design. Instead of a black-box mockup, the founder gets:

> Your prototype uses the **healthcare** template because your idea is clinical and involves booking.
> The **pets** screen exists because your idea is veterinary. The **moderation queue** exists because
> you have reviews and a two-sided marketplace. The **intake form** exists because booking plus
> healthcare needs a visit-details step before payment.
