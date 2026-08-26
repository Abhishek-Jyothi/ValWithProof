# Authoring guide

Five things you will extend, in rough order of how often you will touch them.

---

## 1. Add a feature

`src/features/feature-map.core.json` or `feature-map.domain.json`. A feature maps a word a founder
might use onto concrete UI.

```json
{
  "id": "loyalty-tiers",
  "label": "Loyalty tiers",
  "category": "growth",
  "aliases": ["loyalty tier", "membership levels", "gold member", "vip tier"],
  "requires": ["loyalty-rewards"],
  "screen": { "id": "tiers", "title": "Your tier", "shape": "detail", "nav": "secondary", "persona": "consumer" },
  "extraScreens": ["rewards"],
  "entities": ["Tier", "TierBenefit"],
  "flow": ["Earn points", "Reach a tier", "Redeem"],
  "inject": [{ "screen": "profile", "region": "header", "component": "ScoreBadge" }]
}
```

| Field | Meaning |
| --- | --- |
| `aliases` | Every phrasing you expect. Longest alias wins, so `live chat support` beats `chat`. |
| `screen` | The screen this feature contributes. `shape` picks a layout archetype. |
| `extraScreens` | Ids of additional screens; unknown ids are stubbed with a guessed shape. |
| `inject` | Components pushed into other screens. Targets: an id, or `@all`, `@main`, `@detail`, `@form`, `@table`. |
| `requires` | Dependencies, expanded recursively so injections never target a missing screen. |
| `nav` | `primary`, `secondary`, `sidebar`, `admin`, `public`, `none`. |
| `persona` | `all`, `consumer`, `provider`, `organisation`, `internal`. |

Every `component` you name must exist in `src/renderers/aliases.js` — `npm test` fails otherwise.

## 2. Add a template

Copy any `src/templates/*.template.json`, then register it in `TemplateRegistry`'s import list.

```json
{
  "id": "logistics",
  "label": "Logistics",
  "extends": "base",
  "match": {
    "industries": ["logistics"],
    "businessModels": ["commission", "subscription"],
    "keywords": ["freight", "warehouse", "shipment", "fleet"],
    "features": ["fleet-management", "route-optimization", "delivery-tracking"]
  },
  "theme": "corporate",
  "mainScreen": "shipments",
  "vocabulary": { "entity": "Shipment", "provider": "Carrier", "consumer": "Shipper", "mainAction": "Book a shipment" },
  "defaultFeatures": ["delivery-tracking", "maps", "invoicing"],
  "screens": [{ "id": "shipments", "title": "Shipments", "shape": "table", "nav": "primary", "route": "/app/shipments", "order": 11 }],
  "screenOverrides": {
    "landing": { "sections": ["Hero", "TrustStrip", "HowItWorks", "PricingTable", "CtaBanner"] },
    "dashboard": { "widgets": ["KpiRow", "ActiveOrders", "ActivityFeed"] }
  },
  "navigation": { "primary": ["shipments", "tracking"], "sidebar": ["fleet", "analytics"] },
  "flows": [{ "id": "ship", "label": "Quote to delivered", "steps": ["landing", "shipments", "checkout", "tracking"] }]
}
```

Scoring weights: industry 60, business model 12, each matched feature 8, each matched keyword 4.
If you want a template to win outright, add an industry rule that votes for it with a weight.

Vocabulary keys used across the archetypes and sections: `entity`, `entityPlural`, `provider`,
`providerPlural`, `consumer`, `consumerPlural`, `catalogue`, `mainAction`, `primaryCta`, `secondaryCta`.

## 3. Add a rule

`src/rules/rulesets/*.json`. Rules are the place for logic that depends on a *combination* of signals;
anything true of a feature in isolation belongs in the feature map instead.

```json
{
  "id": "feature.escrow.disputes",
  "description": "Escrow plus a two-sided market implies a dispute path, or the money gets stuck.",
  "priority": 78,
  "when": {
    "all": [
      { "fact": "features", "op": "includes", "value": "escrow" },
      { "fact": "roles", "op": "includes", "value": "provider" }
    ]
  },
  "then": [
    { "action": "addScreens", "screens": ["disputes"], "order": 60 },
    { "action": "addFlow", "id": "dispute", "label": "Raise a dispute", "steps": ["orders", "disputes", "messages"] },
    { "action": "note", "message": "A dispute path was added because funds are held in escrow." }
  ]
}
```

**Facts:** `idea`, `problem`, `text`, `industry.key`, `industry.confidence`, `businessModel.key`,
`platform.web|mobile|api|responsive`, `platforms`, `personas`, `personaIds`, `personaLabels`,
`personaText`, `roles`, `features`, `featureCount`, `declaredFeatures`, `declaredFeatureCount`,
`featureCategories`, `device`, `tags`, `themeId`.

**Operators:** `eq`, `neq`, `in`, `notIn`, `includes`, `includesAny`, `includesAll`, `includesNone`,
`matches`, `matchesAny`, `gt`, `gte`, `lt`, `lte`, `exists`, `truthy`, `countGte`. Combine with
`all` / `any` / `not`.

**Actions:** `useTemplate`, `setTheme`, `addScreen`, `addScreens`, `inject`, `addNavItem`, `addEntity`,
`addFlow`, `setVocabulary`, `addPersonaDashboard`, `tag`, `note`.

**Priority:** low runs first, high wins on conflicts (`setTheme`, `setVocabulary`) and can react to
tags set earlier. Conventional bands: 100+ industry, 90s persona, 70–85 feature combinations,
60s business model and platform, under 20 fallbacks.

Rules can also come from your database at runtime:

```js
const generator = new PrototypeGenerator();
generator.rules.register(await loadTenantRules(tenantId));
```

## 4. Add a theme

`src/theme/themes.json`. Provide `color`, `type`, `shape` and `space`; `ThemeEngine` compiles them to
`--pg-*` custom properties. No component hardcodes a colour, so a new theme needs zero code.

```json
"vibrant": {
  "label": "Vibrant",
  "mode": "light",
  "color": { "bg": "#fffdf7", "surface": "#ffffff", "surfaceAlt": "#fff1dd", "border": "#f0ddc2",
             "text": "#1d1408", "muted": "#6b5a42", "accent": "#e2571f", "accentText": "#ffffff",
             "success": "#2f8f5b", "warning": "#c08a00", "danger": "#c33a2c" },
  "type": { "display": "'Bricolage Grotesque', system-ui, sans-serif", "body": "'Inter', system-ui, sans-serif",
            "mono": "ui-monospace, monospace", "scale": 1.05 },
  "shape": { "radius": "16px", "radiusLarge": "28px", "border": "1px", "shadow": "0 2px 8px rgba(29,20,8,.08)" },
  "space": { "unit": "8px", "gutter": "26px", "section": "80px" }
}
```

## 5. Add a component

Two steps, and usually only the first:

1. **Alias it** in `src/renderers/aliases.js` if an existing primitive can express it:
   ```js
   DriverRail: ['CardGrid', { variant: 'avatars', title: 'Drivers on shift' }],
   ```
2. **Implement a primitive** only when nothing fits. Add it to
   `renderers/react/components/primitives.jsx` and to the `P` map in `renderers/html/HtmlRenderer.js`,
   using the shared class names in `renderers/styles.js`, then alias it.

For a bespoke component in your own app, register it at runtime instead of editing the package:

```js
import { registerComponent } from '@valwithproof/prototype-engine/react';
registerComponent('Chart', MyRechartsChart);
```

## 6. Add a layout archetype

`src/screens/archetypes.json`. Declare the regions, their desktop order, the mobile stack order and
the default nodes.

```json
"split-review": {
  "label": "Side-by-side review",
  "chrome": "app",
  "regions": ["header", "aside", "main", "toolbar"],
  "mobileOrder": ["header", "main", "aside"],
  "nodes": {
    "header": [{ "type": "PageHeader", "props": { "title": "{{screen.title}}" } }],
    "aside":  [{ "type": "Media", "props": { "variant": "block" } }],
    "main":   [{ "type": "Form", "props": { "fields": ["decision", "notes"], "submitLabel": "Submit review" } }]
  }
}
```

Nodes support `children` for nesting and `when` for conditional rendering, evaluated at build time
against the same fact scope the rules use:

```json
{ "type": "PricingTable", "when": { "fact": "businessModel.key", "op": "in", "value": ["subscription", "freemium"] } }
```

## Checklist before you commit

```bash
npm test    # determinism, validation, unknown components, template invariants
npm run demo && open examples/output/vet-booking.preview.html
```

`npm test` will catch: a component name with no alias, a template that lost its baseline screens, a
flow pointing at a screen that no longer exists, a duplicate feature id, and any accidental
non-determinism.
