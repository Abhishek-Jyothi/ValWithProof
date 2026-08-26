import { buildProjectModel } from './model/ProjectModel.js';
import { getTarget, listTargets } from './targets/FrameworkTarget.js';
import { zipFiles } from './zip/ZipWriter.js';
import { FULL_CSS } from '../renderers/styles.js';
import './targets/ReactViteTarget.js'; // registers itself

/**
 * Turns a prototype spec into a downloadable project.
 *
 * The split is: the *target* knows one framework's syntax, and this file knows
 * everything that is true regardless of framework — the package manifest, the
 * stylesheet, the theme tokens, the API contract, the README, the licence of
 * the whole thing. Adding Vue means adding a target, not editing this file.
 *
 * The archive is byte-reproducible. Same prototype, same zip, every time — the
 * ZipWriter stamps a fixed date and sorts entries for exactly this reason. It
 * matters more than it sounds: it means a founder can re-download after a week
 * and diff, and see that nothing moved except what they changed.
 */

/* ------------------------------------------------------------- stylesheet */

/**
 * The exported stylesheet is the preview's stylesheet with the explorer chrome
 * removed and the app shell added.
 *
 * Sharing the source is the point. If these were two hand-maintained files they
 * would agree for about a week, and the export's whole claim — "this is the
 * thing you just previewed" — would quietly stop being true.
 */
function projectStylesheet() {
  const chromeless = FULL_CSS
    .split('\n')
    .filter((line) => !/^\.pg-(shell|explorer|stage|stagebar|toggle|screenwrap|meta|flow)\b/.test(line))
    .join('\n');

  return `/*
 * Prototype stylesheet.
 *
 * Every rule is written against the theme's custom properties, which live in
 * theme/tokens.css. To re-theme the whole app, replace that file — nothing in
 * here names a colour.
 */
${chromeless}

/* ------------------------------------------------------------ app shell */
/* The preview ran inside an explorer; a real app needs its own frame. */
body { margin: 0; background: var(--pg-color-bg); color: var(--pg-color-text); font-family: var(--pg-font-body); }
.pg-frame { border: none; border-radius: 0; max-width: none; min-height: 100vh; }
.pg-app { display: grid; grid-template-columns: 240px minmax(0, 1fr); min-height: 100vh; }
.pg-app .pg-sidebar { width: auto; overflow-y: auto; max-height: 100vh; position: sticky; top: 0; }
.pg-app .pg-canvas { max-width: var(--pg-space-content-max, 1180px); width: 100%; }
.pg-frame[data-shell="top"] .pg-app { grid-template-columns: 1fr; }
.pg-frame[data-shell="top"] .pg-sidebar {
  position: static; max-height: none; width: 100%; flex-direction: row;
  align-items: center; gap: 6px; overflow-x: auto; border-right: none;
  border-bottom: 1px solid var(--pg-color-border);
}
.pg-frame[data-shell="top"] .pg-sidebar a { white-space: nowrap; }

.pg-visually-hidden {
  position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
  overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0;
}
.pg-skeleton {
  height: 10px; border-radius: 5px; background: var(--pg-color-surface-alt);
  border: 1px solid var(--pg-color-border);
}
.pg-empty { display: grid; place-items: center; gap: 10px; padding: 48px 16px; text-align: center; }
.pg-empty-icon {
  width: 42px; height: 42px; border-radius: 12px;
  background: var(--pg-color-surface-alt); border: 1px solid var(--pg-color-border);
}

/* Focus is never removed, only restyled — a keyboard user has to be able to
   see where they are. */
a:focus-visible, button:focus-visible, input:focus-visible, [tabindex]:focus-visible {
  outline: 2px solid var(--pg-color-focus); outline-offset: 2px;
}

@media (max-width: 860px) {
  .pg-app { grid-template-columns: 1fr; }
  .pg-app .pg-sidebar {
    position: static; max-height: none; flex-direction: row;
    overflow-x: auto; border-right: none; border-bottom: 1px solid var(--pg-color-border);
  }
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: .01ms !important; transition-duration: .01ms !important; }
}
`;
}

function tokensCss(theme) {
  const vars = Object.entries(theme.cssVariables || {})
    .map(([key, value]) => `  ${key}: ${value};`)
    .join('\n');

  return `/*
 * Theme: ${theme.label || theme.id}
 * ${theme.provenance ? `${theme.provenance.designStyle} · ${theme.provenance.primaryColor}/${theme.provenance.accentColor} · ${theme.provenance.typography}` : theme.mode}
 *
 * Generated from the ValWithProof industry theme pack. Every value below was
 * derived, not hand-picked, and each foreground pair was checked against WCAG
 * 2.1 before it shipped:
 *
 *   body text on background     ${theme.contrast?.textOnBg ?? '—'}:1
 *   secondary text on background ${theme.contrast?.mutedOnBg ?? '—'}:1  (AA floor 4.5)
 *   accent on background        ${theme.contrast?.accentOnBg ?? '—'}:1  (UI floor 3.0)
 *   label on accent             ${theme.contrast?.accentTextOnAccent ?? '—'}:1
 *
 * Swap this file for another theme's and the app restyles completely. Nothing
 * outside it names a colour, a radius or a font.
 */
:root {
${vars}
}
`;
}

/* ------------------------------------------------------------ api contract */

/**
 * The endpoints the prototype implies, as documentation.
 *
 * The model knows them, so withholding them would be perverse. Emitting them as
 * a running server would be worse: an Express app with no database behind it is
 * a pile of TODOs wearing a framework. A contract a developer can implement
 * against is the honest artifact.
 */
function apiContract(model) {
  const byController = new Map();
  for (const endpoint of model.endpoints) {
    if (!byController.has(endpoint.controller)) byController.set(endpoint.controller, []);
    byController.get(endpoint.controller).push(endpoint);
  }

  const sections = [...byController.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([controller, endpoints]) => {
      const rows = endpoints
        .map((e) => `| \`${e.method}\` | \`${e.path}\` | ${e.summary || e.action || ''} |`)
        .join('\n');
      return `### ${controller}\n\n| Method | Path | Purpose |\n| --- | --- | --- |\n${rows}\n`;
    })
    .join('\n');

  const entities = model.entities
    .map((entity) => {
      const fields = entity.fields
        .map((f) => `| \`${f.name}\` | ${f.type}${f.optional ? ' (optional)' : ''} | ${f.default ? `default \`${f.default}\`` : ''} |`)
        .join('\n');
      return `### ${entity.name}\n\n| Field | Type | Notes |\n| --- | --- | --- |\n${fields}\n`;
    })
    .join('\n');

  return `# API contract

This project ships the frontend. The backend is described here rather than
generated, because a generated server with no data behind it is scaffolding you
would spend longer deleting than writing.

Every endpoint below was derived from a feature the prototype actually contains
— nothing is here speculatively.

## Endpoints (${model.endpoints.length})

${sections}
## Entities (${model.entities.length})

${entities}
`;
}

/* ------------------------------------------------------------------ readme */

function readme(model, target) {
  const scripts = target.scripts();
  const theme = model.theme;

  return `# ${model.displayName}

${model.description}

Generated by **ValWithProof** from a one-paragraph idea. Build \`${model.prototype.buildId}\`,
export \`${model.exportId}\`.

## Run it

\`\`\`bash
npm install
npm run dev
\`\`\`

Then open http://localhost:${target.devPort}.

| Script | What it does |
| --- | --- |
${Object.entries(scripts).map(([name, cmd]) => `| \`npm run ${name}\` | \`${cmd}\` |`).join('\n')}

## What is here

${target.readmeNotes()}

\`\`\`
src/
  components/   ${model.primitives.length} primitives, one file each
  pages/        ${model.pages.length} screens, one file each
  routes.*      every screen with its route, persona and public flag
  theme/        the theme's tokens — swap this file to re-theme
  styles/       the prototype stylesheet, written against those tokens
  data/         copy and navigation, extracted out of the components
docs/
  api-contract.md   ${model.endpoints.length} endpoints and ${model.entities.length} entities the prototype implies
  decisions.md      why this prototype looks the way it does
\`\`\`

## The theme

**${theme.label || theme.id}**${theme.provenance ? ` — ${theme.provenance.designStyle}, ${theme.provenance.typography}, ${theme.provenance.layout} layout` : ''}.

Chosen from a pack of 1,000 industry themes${theme.industry ? ` for ${theme.industry}` : ''}. Colours were derived
from three named brand colours and then checked: body text sits at
${theme.contrast?.textOnBg ?? '—'}:1 against the background and secondary text at
${theme.contrast?.mutedOnBg ?? '—'}:1, both above the WCAG AA floor of 4.5:1.

To change it, replace \`src/theme/tokens.css\` and the six \`data-*\` attributes on
the frame in \`src/App.${target.componentExt}\`. Nothing else refers to a colour.

## What this is not

A prototype, not a product. The pages render against fixtures; there is no
database, no auth and no persistence. \`docs/api-contract.md\` has the endpoints
and entity shapes to build against when you are ready for the other half.
`;
}

function decisions(model, spec) {
  const selection = spec?.meta?.themeSelection;
  const reasons = selection?.reasons?.length
    ? selection.reasons.map((r) => `- ${r.why} *(+${r.points})*`).join('\n')
    : '- Chosen directly, no scoring ran.';

  return `# Why this prototype looks like this

Every decision below was made by a rule, and every rule is named. Nothing here
came from a language model, so all of it can be argued with.

## Industry

Classified as **${model.prototype.industry}**${selection?.industry ? `, narrowed to **${selection.industry}**` : ''}.
${selection?.matchedTerms?.length ? `\nMatched on: ${selection.matchedTerms.map((t) => `\`${t}\``).join(', ')}.` : ''}
${selection?.overrodeClassifier ? `\n> The classifier said *${selection.overrodeClassifier.wouldHaveBeen}* with confidence ${selection.overrodeClassifier.confidence}. Term evidence for *${selection.industry}* was strong enough to override it.` : ''}

## Template

**${model.prototype.templateLabel}**${spec?.meta?.templateReasons?.length ? `\n\n${spec.meta.templateReasons.map((r) => `- ${r}`).join('\n')}` : ''}

## Theme

**${model.theme.label || model.theme.id}**, picked ${selection?.mode === 'user' ? 'by hand from the gallery' : 'by scoring the industry\'s ten themes'}.

${reasons}
${selection?.penalties?.length ? `\nCounted against it:\n\n${selection.penalties.map((r) => `- ${r.why} *(${r.points})*`).join('\n')}` : ''}

## Screens

${model.pages.length} screens: ${model.pages.filter((p) => p.origin === 'template').length} from the template,
${model.pages.filter((p) => p.origin !== 'template').length} added because of a specific feature.

${model.pages.map((p) => `- **${p.title}** \`${p.route}\` — ${p.goal || 'no stated goal'}`).join('\n')}
`;
}

/* ------------------------------------------------------------------ public */

export const EXPORT_TARGETS = () => listTargets();

/**
 * @param {object} spec     a prototype spec
 * @param {object} [options]
 * @param {string} [options.framework='react-vite']
 * @param {'ts'|'js'} [options.language='ts']
 * @returns {{files: Record<string,string>, model: object, filename: string}}
 */
export function buildProject(spec, options = {}) {
  const framework = options.framework || 'react-vite';
  const Target = getTarget(framework);
  if (!Target) throw new Error(`Unknown export target "${framework}".`);

  const model = buildProjectModel(spec, { framework, language: options.language || 'ts' });
  const target = new Target(model);

  const { dependencies, devDependencies } = target.dependencies();

  const files = {
    ...target.files(),
    'package.json': `${JSON.stringify(
      {
        name: model.name,
        private: true,
        version: '0.1.0',
        type: 'module',
        description: model.description,
        scripts: target.scripts(),
        dependencies,
        devDependencies
      },
      null,
      2
    )}\n`,
    'src/styles/prototype.css': projectStylesheet(),
    'src/theme/tokens.css': tokensCss(model.theme),
    'src/theme/theme.json': `${JSON.stringify(model.theme, null, 2)}\n`,
    'docs/api-contract.md': apiContract(model),
    'docs/decisions.md': decisions(model, spec),
    'prototype.spec.json': `${JSON.stringify(spec, null, 2)}\n`,
    'README.md': readme(model, target),
    '.gitignore': ['node_modules', ...target.gitignore(), '.DS_Store', '*.local', '.env'].join('\n') + '\n'
  };

  return { files, model, filename: `${model.name}-${model.exportId}.zip` };
}

/** The same project, as a zip buffer. */
export function exportProjectZip(spec, options = {}) {
  const { files, model, filename } = buildProject(spec, options);
  return { buffer: zipFiles(files), filename, model, fileCount: Object.keys(files).length };
}
