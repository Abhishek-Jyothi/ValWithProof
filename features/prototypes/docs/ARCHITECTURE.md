# Architecture

Eleven subsystems, each one a separate module with a single job. Data flows one way; no module
reaches backwards into an earlier stage.

```
 signals (from your NLP layer)
    │
    ▼
┌─────────────┐   canonical context: industry, personas, platform, model, features
│ Normalizer  │   src/normalize/Normalizer.js
└─────────────┘
    │
    ▼
┌─────────────┐   pass 1 — enough to choose a template
│ Rule Engine │   src/rules/RuleEngine.js
└─────────────┘
    │
    ▼
┌──────────────────┐  scoring: industry 60, model 12, feature 8, keyword 4, + rule boosts
│ TemplateRegistry │  src/templates/TemplateRegistry.js
└──────────────────┘
    │
    ▼
┌─────────────┐   pass 2 — same rules, now aware of the template's default features
│ Rule Engine │   produces the blueprint: screens, injections, nav, flows, vocabulary, theme, tags
└─────────────┘
    │
    ▼
┌──────────────────┐  archetype + blueprint + template override + injections + interpolation
│ ScreenGenerator  │  src/screens/ScreenGenerator.js
└──────────────────┘
    │
    ├──► NavigationGenerator ──► header / primary / sidebar / admin / footer / mobile tabs
    ├──► FlowGenerator ────────► validated user journeys
    ├──► SitemapGenerator ─────► tree, routes, edges
    └──► ThemeEngine ──────────► tokens + CSS variables
    │
    ▼
 PrototypeSpec (JSON)  ──►  React renderer  |  HTML export  |  your own renderer
```

---

## 1. Folder structure

See the table in `README.md`. The rule that governs it: **anything a non-engineer might want to
change lives in a `.json` file**; anything that interprets those files lives in a `.js` file next to
them. `templates/`, `features/`, `rules/rulesets/`, `screens/archetypes.json`, `screens/sections.json`
and `theme/themes.json` are the content layer. Everything else is engine.

## 2. Component architecture

Three layers, deliberately separated so the renderer can be swapped:

1. **Spec layer** — `{ type, props, children }` nodes inside named regions. Pure JSON, no framework.
2. **Alias layer** (`src/renderers/aliases.js`) — maps ~180 component names onto 25 primitives plus a
   variant. `CuisineRail`, `ReorderRail` and `TrendingRail` are all `CardGrid` with `variant: 'rail'`.
   This is why adding a component to a template costs one line, not a new React file.
3. **Primitive layer** — 25 components implemented once per renderer
   (`renderers/react/components/primitives.jsx`, `renderers/html/HtmlRenderer.js`).

Primitives: `Nav, Footer, Hero, CtaBanner, PricingTable, ItemsBlock, CardGrid, Header, Toolbar,
SearchBar, List, Table, Board, Calendar, MapBlock, Timeline, Chart, StatCards, Panel, FloatingButton,
Chat, Media, Editor, Form, AuthCard, PaymentWidget, Placeholder`.

An unmapped name renders as `Placeholder` with its own name printed, so a half-finished template
still previews instead of crashing.

## 3. Rule engine

Rules are JSON documents with a condition tree and a list of actions:

```json
{
  "id": "feature.booking.healthcare",
  "priority": 85,
  "when": {
    "all": [
      { "fact": "features", "op": "includes", "value": "booking" },
      { "fact": "industry.key", "op": "eq", "value": "healthcare" }
    ]
  },
  "then": [
    { "action": "addScreen", "screen": { "id": "intake-form", "title": "Visit details", "shape": "form" } },
    { "action": "addFlow", "id": "appointment", "steps": ["landing", "search", "booking", "payment", "confirmation"] }
  ]
}
```

- **Conditions** — `all`, `any`, `not`, plus 17 operators (`eq`, `in`, `includes`, `includesAny`,
  `includesAll`, `includesNone`, `matches`, `matchesAny`, `countGte`, `gt/gte/lt/lte`, `exists`,
  `truthy`, …). Adding an operator is the only code change the rule language ever needs.
- **Facts** — the canonical context plus derived facts: `features`, `declaredFeatures`,
  `declaredFeatureCount`, `personaIds`, `personaText`, `roles`, `platforms`, `text`, `tags`, `themeId`.
  `declaredFeatureCount` deliberately ignores template defaults so "the founder said almost nothing"
  stays detectable in pass 2.
- **Actions** — `useTemplate`, `setTheme`, `addScreen`, `addScreens`, `inject`, `addNavItem`,
  `addEntity`, `addFlow`, `setVocabulary`, `addPersonaDashboard`, `tag`, `note`.
- **Priority** — rules run **low priority first**, so a high-priority rule's vocabulary wins and later
  rules can react to tags earlier rules set. `industry.healthcare.veterinary` (105) overrides
  `industry.healthcare` (100), which overrides `model.commission` (65).
- **Trace** — every fired rule records its id, description and a plain-English list of effects.

Four rule sets ship: `industry` (template + vocabulary + theme per vertical), `persona` (role-specific
surfaces), `feature` (cross-feature combinations), `model` (business model, platform, device).

## 4. JSON schema

`src/schema/prototype.schema.json` is the contract; `src/schema/validate.js` enforces it without a
dependency. Errors mean the spec cannot render (duplicate screen ids, missing routes, flow steps
pointing at screens that do not exist). Warnings mean it renders imperfectly (unknown shape,
placeholder components, duplicate routes). `spec.validation` is attached to every build.

## 5. Template engine

Templates are JSON with single inheritance from `base`:

- **Screens** merge by id — a child can redefine a title or route without restating the screen.
- **Navigation** groups replace wholesale; unlisted groups are inherited.
- **Flows** union by id, child wins.
- **`screenOverrides`** deep-merge, letting a template restyle an inherited screen (landing sections,
  dashboard widgets) without owning the screen.
- A template that declares its own `mainScreen` drops the generic `main` placeholder it inherits.

Selection is scored, then boosted by rules, then explained: `spec.meta.templateReasons` lists exactly
why the template won, and `spec.trace` carries the top five candidates with their scores.

## 6. Rendering engine

`spec → UI` with no template-specific code. A screen is regions; a region is nodes; a node resolves
through the alias table to a primitive. Two renderers ship (React for the app, HTML string for export
and sharing) and both read the same CSS variables emitted by the theme engine, so they look identical.

Conditional rendering (`node.when`) is evaluated at **build** time, not render time, so the emitted
spec contains only nodes that should exist. Nested components use `node.children`.

## 7. UI components

Every component the brief asked for is present, reached through the alias table: Navbar, Sidebar,
Hero, Cards, Buttons, Forms, Charts, Calendar, Pricing cards, FAQ, Testimonials, Search, Tables,
Lists, Maps, Timeline, Comments, Chat window, Notification panel, Payment widget, Analytics cards —
plus roughly 160 more names (`RequestQueue`, `EarningsCard`, `FeeBreakdown`, `KitchenBoard`, …) that
resolve onto the same 25 primitives.

## 8. Screen generator

For each screen, in order:

1. **Archetype** — the layout shape supplies default regions and nodes (24 shapes: `marketing`, `auth`,
   `dashboard`, `list`, `grid`, `table`, `detail`, `form`, `wizard`, `feed`, `chat`, `calendar`, `map`,
   `board`, `editor`, `gallery`, `settings`, `checkout`, `report`, `tracker`, `timeline`, `split`,
   `player`, `wallet`).
2. **Blueprint** — `screens/blueprints/core.screens.json` replaces regions for the shared screens.
3. **Sections** — marketing screens are assembled from a section list, not hardcoded markup.
4. **Widgets** — persona dashboards and template overrides replace the main region with a widget list.
5. **Overrides** — `template.screenOverrides[screenId].regions`.
6. **Injection** — feature and rule injections append components. Targets can be a screen id or an
   alias: `@all`, `@main`, `@detail`, `@form`, `@table`.
7. **Prune and interpolate** — `when` conditions are evaluated, then `{{vocab.*}}`, `{{copy.*}}`,
   `{{product.name}}` and `{{screen.*}}` tokens are resolved into plain strings.

A **screen budget** keeps the result navigable (26 screens by default, 14 for thin input). Baseline
screens, the main screen, anything a flow walks through, and anything backed by a feature the founder
actually named are protected; the rest are dropped and recorded in the trace.

Unknown screen ids are not an error: `#stub()` guesses a shape from the id (`*-dashboard` → dashboard,
`*-log` → table, `*-detail` → detail, …) and generates a usable screen.

## 9. Navigation generator

Derives header, primary, secondary, sidebar (grouped by persona), admin and footer from the screens.
Order comes from the template's navigation groups first, then screen `order`. Mobile gets at most five
bottom tabs with the remainder in a More sheet. Multi-persona products get a persona switcher whose
options carry each role's home route.

## 10. Theme system

Seven themes — `light`, `dark`, `startup`, `corporate`, `modern`, `minimal` and `calm` (clinical,
used for healthcare). Each is a token set (color, type, shape, space) compiled to CSS custom
properties (`--pg-color-accent`, `--pg-shape-radius`, `--pg-font-display`, …). No component hardcodes
a colour, so a theme swap restyles both renderers with zero component changes. Themes can be picked by
rule, by template default, or overridden per build.

## 11. Mobile and desktop support

- Every archetype declares both a desktop `regions` order and a `mobileOrder`.
- Device profiles (`ThemeEngine.DEVICE`) carry width, content max, columns, nav style and type scale.
- Navigation switches from sidebar to bottom tabs; the map archetype swaps its results list for a
  bottom sheet; field personas (driver, technician) generate their screens mobile-first.
- Both renderers ship a desktop/mobile toggle, so one spec previews at both breakpoints.
