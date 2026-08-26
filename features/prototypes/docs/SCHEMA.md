# The JSON contract

Formal schema: `src/schema/prototype.schema.json`. Runtime validator: `src/schema/validate.js`
(no dependencies). Every build attaches its own result at `spec.validation`.

## Top level

```jsonc
{
  "meta":       { /* what was extracted, what was chosen, and why */ },
  "theme":      { /* tokens + CSS variables + device profiles */ },
  "navigation": { /* header, primary, secondary, sidebar, admin, footer, mobile, personaSwitcher */ },
  "screens":    [ /* fully resolved screens */ ],
  "flows":      { "flows": [ /* … */ ], "dropped": [], "primary": "appointment" },
  "sitemap":    { "tree": [], "routes": [], "edges": [], "counts": {} },
  "entities":   ["Appointment", "Pet", "Practitioner"],
  "trace":      [ /* ordered decision log */ ],
  "validation": { "valid": true, "errors": [], "warnings": [] }
}
```

## meta

```jsonc
{
  "specVersion": "1.0.0",
  "buildId": "1k3xq0z",              // hash of the extracted signals — a safe cache key
  "productName": "PetKit",
  "templateId": "healthcare",
  "templateReasons": ["industry:healthcare", "feature:booking", "rule-boost:+120"],
  "industry": "healthcare",
  "industryConfidence": 1,
  "businessModel": "commission",
  "platform": ["web", "mobile"],
  "device": "desktop",
  "personas": [{ "id": "pet-owner", "label": "Pet Owner", "role": "consumer", "primary": true }],
  "features": ["booking", "video-calls", "medical-records", "…"],
  "featureSources": [{ "id": "booking", "source": "declared" },
                     { "id": "payouts", "source": "business-model" },
                     { "id": "notifications", "source": "template-default:healthcare" }],
  "vocabulary": { "entity": "Appointment", "provider": "Veterinarian", "…": "…" },
  "copy": { "heroTitle": "Book a vet visit in a few taps", "…": "…" },
  "tags": ["responsive", "regulated", "two-sided", "multi-persona"],
  "notes": ["Pet profiles replace the generic patient record as the primary subject entity."],
  "warnings": [],
  "generatedFrom": { "idea": "…", "problem": "…", "coreFeatures": ["…"] }
}
```

`featureSources` is worth surfacing in the product: it tells a founder which parts of the prototype
came from their own words (`declared`, `inferred`) and which the engine added on their behalf
(`business-model`, `implied`, `required-by:*`, `template-default:*`).

## screens[]

```jsonc
{
  "id": "search",                    // ^[a-z0-9-]+$, unique
  "title": "Find Veterinarians",     // already interpolated, no tokens left
  "route": "/find",
  "shape": "list",                   // layout archetype
  "chrome": "app",                   // public | app | focus | bare
  "persona": "all",
  "nav": "primary",                  // public | primary | secondary | sidebar | admin | none
  "public": true,
  "device": "all",                   // all | mobile | desktop
  "regionOrder": ["header", "toolbar", "aside", "main"],
  "mobileOrder": ["header", "toolbar", "main", "aside"],
  "regions": { "header": [ /* nodes */ ], "main": [ /* nodes */ ] },
  "meta": {
    "goal": "Primary surface for Find Veterinarians.",
    "sources": ["template:healthcare"],
    "feature": null,
    "injections": ["NotificationBell->header (feature:notifications)"]
  }
}
```

Renderers read `regionOrder` on desktop and `mobileOrder` on mobile. A region declared by the
archetype but empty is omitted, so a renderer can iterate without guarding.

## nodes

```jsonc
{
  "type": "AuthCard",                // resolved through renderers/aliases.js
  "key": "login.main.0.1a2b3c4",     // stable, derived from position + type
  "props": { "title": "Sign in to PetKit", "submitLabel": "Sign in" },
  "children": [{ "type": "Form", "props": { "fields": ["email", "password"] } }],
  "injectedBy": "feature:social-login"   // present only on injected nodes
}
```

Authoring-time nodes may also carry `when` (a rule condition). It is evaluated during generation and
never appears in the output, so consumers never have to interpret conditions.

## navigation

```jsonc
{
  "header": { "brand": "PetKit", "items": [ /* navItem */ ], "actions": [{ "label": "Book a vet visit", "route": "/signup", "variant": "primary" }] },
  "primary":   [ /* navItem */ ],
  "secondary": [ /* navItem */ ],
  "sidebar":   [{ "persona": "provider", "label": "Veterinarian tools", "items": [ /* navItem */ ] }],
  "admin":     [ /* navItem */ ],
  "footer":    [ /* navItem */ ],
  "mobile":    { "style": "bottom-tabs", "items": [ /* max 5, last may be More */ ], "overflow": [] },
  "personaSwitcher": { "label": "Viewing as", "options": [{ "id": "veterinarian", "role": "provider", "home": "/app/practice" }] }
}
```

`navItem` is `{ id, label, route, icon, persona, group, public }`. Icons are semantic names
(`gauge`, `search`, `bell`, `calendar`, …) so any icon set can be mapped in.

## flows

```jsonc
{
  "flows": [{
    "id": "appointment",
    "label": "Book an appointment",
    "persona": "all",
    "source": "feature.booking.healthcare",
    "entry": "landing",
    "exit": "my-bookings",
    "steps": [{ "screen": "landing", "label": "PetKit", "route": "/" },
              { "screen": "search",  "label": "Find Veterinarians", "route": "/find" }]
  }],
  "dropped": [{ "flow": "care-journey", "step": "prescriptions" }],
  "primary": "appointment"
}
```

Steps are validated against the generated screens, so a flow can never point at a dead end. Dropped
steps are reported rather than silently removed.

## theme

```jsonc
{
  "id": "calm",
  "mode": "light",
  "tokens": { "color": {}, "type": {}, "shape": {}, "space": {} },
  "cssVariables": { "--pg-color-accent": "#12707c", "--pg-shape-radius": "12px", "--pg-font-display": "…" },
  "devices": { "desktop": { "width": 1280, "columns": 12, "navStyle": "sidebar" },
               "mobile":  { "width": 390,  "columns": 4,  "navStyle": "bottom-tabs" } }
}
```

Apply `cssVariables` to any wrapper element — `<div style={spec.theme.cssVariables}>` in React, or a
`:root` block in exported HTML — and every component picks it up.

## trace

An ordered array mixing stage entries and rule entries:

```jsonc
[
  { "stage": "normalize", "features": ["booking", "chat"], "industry": "healthcare" },
  { "stage": "template", "chosen": "healthcare", "reasons": ["industry:healthcare"], "ranking": [ /* top 5 */ ] },
  { "stage": "rule", "rule": "industry.healthcare.veterinary", "description": "…", "priority": 105,
    "matched": true, "effects": ["vocabulary: provider, providerPlural", "screen \"pets\" added"] },
  { "stage": "budget", "dropped": ["order-detail", "orders", "reviews"] },
  { "stage": "flows", "dropped": [] }
]
```

## Validation

| Level | Examples |
| --- | --- |
| **Error** (cannot render) | missing `meta.buildId` or `templateId`; no screens; duplicate screen id; route not starting with `/`; node without a `type`; flow step pointing at a missing screen |
| **Warning** (renders imperfectly) | unknown theme or shape; duplicate route; screen with zero components; component that will fall back to a placeholder; navigation pointing at a missing screen |

```js
import { validatePrototype } from '@valwithproof/prototype-engine';
import { KNOWN_COMPONENTS } from '@valwithproof/prototype-engine/src/renderers/aliases.js';

const { valid, errors, warnings } = validatePrototype(spec, { knownComponents: KNOWN_COMPONENTS });
```

## Stability guarantees

- `buildId` changes only when the extracted signals change.
- Screen ids and routes are stable for a given template + feature set, so you can store per-screen
  annotations or founder comments against them.
- `specVersion` follows semver: additive fields are minor, renamed or removed fields are major.
