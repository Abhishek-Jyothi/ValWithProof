# ValWithProof — AI Prototype Generator

A deterministic prototype generator. It takes the signals your existing NLP layer already extracts
from a startup idea (industry, problem, users, platform, business model, core features) and emits a
JSON **prototype spec**: screens, navigation, user flows, a sitemap, a theme and a decision trace.

**No LLM is called at runtime.** No OpenAI, no Claude, no Gemini, no network. Every decision comes
from JSON templates, a feature map, a rule engine and layout archetypes. The same idea always
produces byte-identical output, which is what makes prototypes diffable, cacheable and explainable.

```
idea → normalize → rules → template → rules → screens → navigation → flows → sitemap → theme → spec → renderer
```

## Quick start

```bash
npm start         # web app: type an idea, get a prototype -> http://localhost:4000
npm run demo      # generates 12 sample prototypes into examples/output/
npm test          # 64 checks: determinism, validation, invariants, model parity
```

Industry detection is backed by a classifier trained on 75,658 real startup
descriptions (`ml/README.md`). It still runs offline with zero dependencies —
training happens in Python, inference is plain JavaScript scoring a JSON model.

```js
import { generatePrototype, renderPrototypeToHtml } from '@valwithproof/prototype-engine';

const spec = generatePrototype({
  idea: 'A platform where pet owners can book veterinarians online.',
  problem: 'Pet owners call five clinics before finding one with an open slot.',
  industry: 'Veterinary healthcare',
  users: ['Pet owner', 'Veterinarian', 'Clinic admin'],
  platform: ['web', 'mobile'],
  businessModel: 'commission',
  coreFeatures: ['appointment booking', 'video consultation', 'pet medical history', 'payments', 'reviews', 'chat']
});

spec.meta.templateId;        // 'healthcare'
spec.screens.length;         // 26
spec.screens[4].regions;     // { header: [...], toolbar: [...], main: [...] }
spec.flows.flows[0].steps;   // landing → search → listing-detail → booking → …

renderPrototypeToHtml(spec); // one self-contained HTML file, every screen, desktop + mobile
```

In React:

```jsx
import PrototypePreview from '@valwithproof/prototype-engine/react';

<PrototypePreview spec={spec} />
```

## What is in the box

| Piece | Count | Where |
| --- | --- | --- |
| Prototype templates | 11 (+ abstract base) | `src/templates/*.template.json` |
| Baseline screens every template inherits | 11 | `src/templates/base.template.json` |
| Feature mappings | 151 | `src/features/feature-map.*.json` |
| Rules | 60 across 4 rule sets | `src/rules/rulesets/*.json` |
| Layout archetypes | 24 | `src/screens/archetypes.json` |
| UI primitives | 25, reached by ~180 component names | `src/renderers/aliases.js` |
| Industry themes | 1,000 across 100 industries | `src/theme/industry-themes.json` |
| Base themes | 7 | `src/theme/themes.json` |
| Export targets | React + Vite (TS or JS) | `src/export/targets/` |

## Folder structure

```
prototype-generator/
├── src/
│   ├── index.js                       Public API
│   ├── core/
│   │   ├── PrototypeGenerator.js      Pipeline orchestrator
│   │   └── utils.js                   Deterministic helpers (hash, merge, interpolate)
│   ├── normalize/
│   │   ├── Normalizer.js              Raw NLP output → canonical build context
│   │   └── lexicon.json               Industry / persona / platform / model synonyms
│   ├── features/
│   │   ├── FeatureRegistry.js         Alias resolution, text scan, dependency expansion
│   │   ├── feature-map.core.json      Identity, money, commerce, scheduling, comms, social, trust
│   │   ├── feature-map.domain.json    Logistics, content, learning, health, AI, ops, growth, verticals
│   │   └── implications.json          Business-model and platform implications
│   ├── rules/
│   │   ├── RuleEngine.js              Declarative rules → blueprint + trace
│   │   ├── conditions.js              Operators and derived facts
│   │   └── rulesets/                  industry / persona / feature / model rules
│   ├── templates/
│   │   ├── TemplateRegistry.js        Inheritance resolution + template scoring
│   │   ├── base.template.json         The ten screens everything inherits
│   │   └── <11 verticals>.template.json
│   ├── screens/
│   │   ├── ScreenGenerator.js         Archetype + blueprint + override + injection → screen
│   │   ├── archetypes.json            24 layout shapes with region maps
│   │   ├── sections.json              Marketing section → node definitions
│   │   └── blueprints/core.screens.json
│   ├── navigation/
│   │   ├── NavigationGenerator.js     Header, primary, sidebar, admin, footer, mobile tabs
│   │   ├── SitemapGenerator.js        Site map tree, routes and edges
│   │   └── FlowGenerator.js           User flow engine
│   ├── theme/
│   │   ├── ThemeEngine.js             Tokens → CSS variables
│   │   ├── themes.json                light, dark, startup, corporate, modern, minimal, calm
│   │   ├── color.js                   sRGB kernel: mixing, WCAG contrast, legibility floors
│   │   ├── IndustryThemeEngine.js     Two-stage theme selection, with reasons
│   │   └── industry-themes.json       1,000 compiled themes (built by tools/)
│   ├── export/
│   │   ├── ProjectExporter.js         Spec → runnable project → zip
│   │   ├── model/ProjectModel.js      Framework-agnostic project IR
│   │   ├── targets/ReactViteTarget.js React + Vite emitter
│   │   ├── targets/primitives.js      The 25 primitives, as JSX and Vue
│   │   └── zip/ZipWriter.js           Reproducible zip, node:zlib only
│   ├── copy/CopyEngine.js             Deterministic microcopy, no model calls
│   ├── schema/
│   │   ├── prototype.schema.json      The output contract
│   │   └── validate.js                Dependency-free validator
│   └── renderers/
│       ├── aliases.js                 Component name → primitive + variant
│       ├── styles.js                  One stylesheet, driven by theme variables
│       ├── html/HtmlRenderer.js       Self-contained HTML export
│       └── react/                     PrototypePreview + 25 primitives
├── tools/
│   ├── build-theme-pack.js            CSV → 1,000 token sets, contrast-checked
│   └── theme-vocabulary.js            What "Navy", "Glass Cards", "Data-dense" mean
├── data/
│   └── industry-ui-themes.csv         The 1,000-row source of truth
├── examples/
│   ├── sample-ideas.js                12 fixtures shaped like NLP output
│   ├── run.js                         Generates specs + previews
│   ├── selftest.js                    Determinism and invariants
│   ├── themetest.js                   Theme pack, selection and export
│   └── output/                        Sample spec JSON + HTML for all 11 templates
└── docs/
    ├── ARCHITECTURE.md                Every subsystem, and why it is shaped that way
    ├── PIPELINE.md                    How one startup idea becomes a prototype, step by step
    ├── AUTHORING.md                   Adding features, templates, rules, themes, components
    ├── THEMING.md                     The 1,000-theme pack, and how one is chosen
    ├── EXPORT.md                      Downloading a runnable project
    └── SCHEMA.md                      The JSON contract with worked examples
```

## Wiring it into ValWithProof

The engine is pure ESM with zero dependencies, so it runs in a Next.js route handler, a Node/Express
service or a background worker. A typical wiring:

```js
// app/api/prototype/route.js
import { generatePrototype } from '@valwithproof/prototype-engine';

export async function POST(request) {
  const { analysisId, signals } = await request.json();
  const spec = generatePrototype(signals);           // ~10ms, no external calls
  await supabase.from('prototypes').upsert({
    analysis_id: analysisId,
    build_id: spec.meta.buildId,                     // stable: use it as your cache key
    spec
  });
  return Response.json({ buildId: spec.meta.buildId, screens: spec.screens.length });
}
```

Because `spec.meta.buildId` is a hash of the extracted signals, you can skip regeneration entirely
when the analysis has not changed, and you can diff two builds to show a founder what changed after
they refined their idea.

## Design constraints this respects

- **No LLM, no network, no randomness.** `Math.random()` and `Date.now()` appear nowhere in `src/`.
- **No hardcoded HTML.** Screens are JSON; the renderer is the only place markup exists, and it is
  written against 25 primitives rather than per-template markup.
- **Content is data.** Templates, features, rules, archetypes, sections and themes are all JSON. A
  new vertical or a new feature is a JSON edit, not a code change.
- **Explainable output.** `spec.trace` records every rule that fired and what it produced, and each
  screen carries `meta.sources` and `meta.injections`. That is the "proof" half of ValWithProof.
- **Degrades instead of failing.** Unknown features become synthesized screens, unknown components
  become labelled placeholders, thin input produces a smaller prototype plus a warning.
