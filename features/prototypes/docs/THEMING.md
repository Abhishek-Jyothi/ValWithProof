# Theming

How 1,000 rows of English become a prototype that looks like it belongs to its
industry, and how one of them is chosen in about a millisecond.

## The source

`data/industry-ui-themes.csv` — 100 industries × 10 themes, each row naming a
design style, three colours, a typeface, a layout, a navigation shell, a hero, a
card style and a CTA style:

```
FinTech,1,Modern Minimal — FinTech,Minimal,Navy,White,Blue,Inter,Dashboard,
Sidebar Navigation,Minimal Hero,Soft Cards,Solid,...
```

None of that is renderable. "Navy" is not a background, and a renderer needs a
background, a surface, a border, body text, muted text, an accent and a colour
legible *on* the accent — each holding a contrast ratio.

## The compile step

```bash
npm run themes:build     # data/…csv → src/theme/industry-themes.json
```

Deliberately a build step, not a runtime one. Deriving 1,000 palettes and
checking every contrast pair costs a couple of seconds; doing it per request
would put that on the hot path of a generator whose whole pitch is that it
answers instantly. Compiling once also makes the result reviewable — a change to
the colour ramp shows up as a diff across every theme it touched.

The compiler is strict. An unrecognised colour, font or style name aborts the
build rather than falling back to a default, because a pack that looks complete
and is quietly wrong in forty places is worse than one that fails loudly.

### Where the numbers come from

`tools/theme-vocabulary.js` is the dictionary: one hex per named colour, one
font stack per typeface, one set of shape and rhythm values per design style.
Changing what "Bold" means is a data edit that re-tunes all 100 themes using it.

`src/theme/color.js` derives everything else. Two decisions in there matter:

**Mixing is sRGB, not linear light.** Linear is the physically correct model for
light, but a UI ramp is a perceptual staircase, and near black linear climbs it
far too fast — a 5% white lift off `#0a0c11` lands at mid grey when every
designer means a barely-lifted panel. It also washes tints out at the light end,
turning a navy-tinted border into flat grey. CSS `color-mix(in srgb, …)` behaves
the same way, so tokens derived here match what a developer gets writing the mix
by hand in the exported project.

**The dark ground is not "the primary, darkened."** Darkening a saturated navy
far enough to sit behind body text kills the hue and leaves black. Instead a
neutral near-black is tinted *toward* the primary, keeping the brand visible at
a luminance text can actually sit on.

### Accessibility is enforced, not attempted

Every foreground is pushed through `ensureContrast` before it ships:

| Pair | Floor | Why |
| --- | --- | --- |
| body text on background | 13:1 target | headroom for opacity applied downstream |
| secondary text on background | 4.5:1 | "muted" is a visual intention, not a licence to fall under AA |
| accent on background | 3:1 | WCAG's floor for interface colour |
| label on accent | 4.5:1 | it is text |

The build fails if any theme misses. Each theme records what had to be adjusted
and by how much, and those numbers are published in the app's Proof tab and in
the exported `tokens.css` — a claim of accessibility with no number behind it is
just a claim.

Across the current pack: 1,000 themes, 200 dark, 730 needed at least one
adjustment, and the weakest secondary-text contrast anywhere is 4.52:1.

## Selection

`src/theme/IndustryThemeEngine.js`. Two stages, coarse before fine.

### Stage 1 — subject

The engine classifies into 20 industries; the CSV has 100. `fintech` alone
covers twelve of them, and Banking, Lending, Crypto and Accounting do not look
alike. Scoring all 120 of that bucket's themes at once would let a styling
signal ("bold") outvote a subject signal ("mortgage").

So first: which CSV industry is this idea about? Scored purely on term evidence,
weighted by **how rare each term is in the training corpus**. The project
already had that number — `ml/train.py` shipped an idf vector over 75k startup
descriptions — so the theme selector and the industry classifier now agree about
what a distinctive word is:

```
crypto     8.00        portfolio  5.21        health  4.47
```

Rarity beats length as a specificity measure. "Crypto traders with portfolio
analytics" resolves to Cryptocurrency, not Wealth Management.

**Overriding the classifier.** The 20-class model does get beaten — it reads
"premium magazine with subscriptions" as e-commerce, and no theme in that bucket
will look like a magazine. When the classifier was *unsure* **and** an industry
outside its bucket matches far more strongly, the outsider wins and the override
is recorded in the spec. Both conditions are required: a confident
classification is never overturned by keyword matching, which would trade one
kind of error for a noisier one.

### Stage 2 — style

The chosen industry's ten themes are scored against the product's shape. Weights
are ordered by how much authority a signal has:

| Signal | Points | Example |
| --- | --- | --- |
| a style the founder named | 10 | "dark mode" → the Dark theme |
| positioned as premium | 8 | → Premium Luxe or Editorial |
| platform | 6 / −4 | mobile-first wins; a sidebar shell on a phone is penalised |
| data density | 5 | five data-heavy features → a compact layout |
| audience | 4 | operators get dashboards, visitors get conversion layouts |
| trust-sensitive industry | 5 / −2 | healthcare rewards Professional, penalises Bold |
| business model | 2–3 | marketplaces are browsed as grids |
| contrast headroom | 1 | ties break toward the more legible theme |

Inference shades a decision; it never overturns a statement. Ties break on the
lowest theme number, so identical evidence always produces an identical build.

Every point that moved the result carries a sentence. The app shows them, and
so does `docs/decisions.md` in the exported project.

## Traits, not just colours

A theme changes what the renderer emits, not only what it paints. Each carries:

```
density   compact | regular | relaxed
shell     sidebar | top | bottom-tabs
layout    dashboard | analytics | table-led | conversion-led | editorial | …
hero      minimal | gradient | split | statement | metric | trust | dark | …
card      soft | glass | bold | metric | trust | glow | …
cta       solid | outline | gradient | pill | sticky | glow | …
```

These are stamped on the preview frame as `data-*` attributes, and
`TRAIT_CSS` in `src/renderers/styles.js` switches on them. That is what makes
the live picker instant: swapping a theme rewrites six attributes and a few
custom properties, with no re-render and no round trip. Only a hero change
alters the DOM, and only then is the frame reloaded.

## Adding to the pack

1. Add rows to `data/industry-ui-themes.csv`.
2. If they use a new colour, font or style word, define it in
   `tools/theme-vocabulary.js` — the build will tell you exactly which word is
   missing.
3. Map any new industry into an engine bucket in `INDUSTRY_ALIGNMENT`, and give
   it search terms in `INDUSTRY_KEYWORDS` if the name alone is not searchable
   ("PropTech" is not a word founders write).
4. `npm run themes:build && npm run test:theme`.

The build refuses to finish if an industry has no engine bucket, if two buckets
claim the same industry, or if any theme falls below the contrast floor.
