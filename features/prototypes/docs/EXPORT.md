# Code export

Turning a prototype into a project the founder can run, and a developer can
start deleting.

## What comes out

Two downloads, for two different moments.

**Single HTML file.** Every generated screen, a device toggle, the site map and
the flows, in one file with no build step. It is byte-for-byte the same document
the preview iframe is already showing — there is no second render path that
could disagree with the first. This is the one you send to a co-founder.

**React + Vite project.** A real frontend: `npm install`, `npm run dev`, and the
screens open in a browser as components with routes. TypeScript or JavaScript.
This is the one you hand to a developer.

```
GET /api/prototype/:id/download/html
GET /api/prototype/:id/download/zip?language=ts|js
```

## Inside the zip

```
src/
  components/     one file per primitive the prototype uses
  pages/          one file per screen
  routes.tsx      every screen with its route, persona and public flag
  theme/tokens.css  the theme's custom properties, with its contrast numbers
  theme/theme.json  the full theme record
  styles/prototype.css  the stylesheet, written entirely against those tokens
  data/config.ts  copy and navigation, lifted out of the components
  types.ts        entity interfaces derived from the prototype's features
docs/
  api-contract.md  every endpoint and entity the prototype implies
  decisions.md     why this prototype looks the way it does
prototype.spec.json
README.md
```

## Three things this gets right

### It looks identical to the preview

Not similar — identical. The preview and the export share the class names
(`src/renderers/styles.js`), the primitive bodies
(`src/export/targets/primitives.js`) and the theme's custom properties. The
emitter's only job is to restate them as components.

That shared source is load-bearing. Two hand-maintained copies would agree for
about a week, and the export's whole claim — "this is the thing you previewed" —
would quietly stop being true. Building this surfaced two places where they had
already drifted: `items` as a card-count alias was honoured by the preview and
ignored by the export, on both `CardGrid` and `List`. Both are fixed.

### It does not pretend to have a backend

The project model knows the endpoints, the entities and the controllers. It
would have been easy to emit an Express app and a Prisma schema. That produces
scaffolding a developer spends longer deleting than writing, and it implies a
working system that is not there.

So the pages render against fixtures, the API contract ships as documentation
and types, and the README says plainly which half exists.

### It compiles

Every export is type-checked and built before it is considered done —
`tsc --noEmit` clean, `vite build` clean, in both TypeScript and JavaScript.

Getting there required fixing what a naive emitter gets wrong:

- **Imports are derived from the body, not declared beside it.** A hand-kept
  import list is a second source of truth, and it goes stale the first time
  someone edits a primitive — a failure that only surfaces after the founder has
  already downloaded the zip. Hooks, React types and support components are
  detected from the emitted source, and prop *types* count as usage too, so
  `children: ReactNode` pulls in its import even when the body never names it.

- **Only declared props are forwarded.** The screen generator emits a superset,
  including hints the preview also ignores (`showBack`, `ratio`, `grouped`).
  Passing them through fails `tsc` on the founder's first build, and a project
  that does not compile is not an export. Anything dropped is listed in the page
  file's header comment, so this is visible rather than silently lossy.

- **Config is normalised to its declared shape.** Passing the spec's raw nav
  objects through widens `variant` to `string` and fails the type check in a
  file nobody would think to look at.

## Reproducibility

The same prototype always produces a byte-identical zip. `ZipWriter` stamps
every entry 1980-01-01 and emits them in sorted path order for exactly this
reason: a founder can re-download after a week and diff, and see that nothing
moved except what they changed. There is a test asserting it.

## Adding a framework

`FrameworkTarget` is the contract. A subclass provides `files()`,
`dependencies()`, `scripts()` and its identity; everything framework-agnostic —
the manifest, the stylesheet, the tokens, the API contract, the README —
lives in `ProjectExporter.js` and is not touched.

`primitives.js` already carries a `vue` body for all 25 primitives alongside the
`jsx` one, so a Vue target is one emitter, not a rewrite.

```js
import { FrameworkTarget, registerTarget } from './FrameworkTarget.js';

export class SvelteKitTarget extends FrameworkTarget {
  static id = 'sveltekit';
  static label = 'SvelteKit';
  files() { /* … */ }
  dependencies() { /* … */ }
  scripts() { /* … */ }
}

registerTarget(SvelteKitTarget);
```

The model, the module registry, the zip writer and the server route stay as they
are. That split is the whole point.
