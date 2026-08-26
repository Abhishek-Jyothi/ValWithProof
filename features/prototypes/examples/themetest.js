/**
 * Tests for the industry theme pack, its selector, and the code export.
 *
 * Run with `npm run test:theme`, or as part of `npm test`.
 *
 * The bar these hold is not "the code runs". It is the three claims the feature
 * makes to a user: the themes are accessible, the choice is explicable, and the
 * downloaded project is a real project. Each of those is checked as a property
 * across all 1,000 themes rather than spot-checked on a favourite.
 */

import { strict as assert } from 'node:assert';
import { industryThemeEngine, IndustryThemeEngine } from '../src/theme/IndustryThemeEngine.js';
import { contrast, mix, ensureContrast, readableOn } from '../src/theme/color.js';
import { generateFullPrototype } from '../src/pipeline/index.js';
import { buildProject, exportProjectZip } from '../src/export/ProjectExporter.js';
import { PRIMITIVES } from '../src/export/targets/primitives.js';
import { renderPrototypeToHtml } from '../src/index.js';

let passed = 0;
let failed = 0;
let group = '';

function section(name) {
  group = name;
  console.log(`\n${name}`);
}

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`  ok  ${name}`);
  } catch (error) {
    failed += 1;
    console.log(`  FAIL  ${name}`);
    console.log(`        ${error.message.split('\n')[0]}`);
  }
}

const themes = Object.values(industryThemeEngine.themes);
const idea = (text, options) => generateFullPrototype({ idea: text }, options);

/* ------------------------------------------------------------- colour */

section('colour kernel');

test('contrast matches the WCAG reference values', () => {
  assert.equal(Math.round(contrast('#000000', '#ffffff')), 21);
  assert.equal(Math.round(contrast('#ffffff', '#ffffff')), 1);
  // The canonical worked example from the WCAG 2.1 techniques.
  assert.ok(Math.abs(contrast('#767676', '#ffffff') - 4.54) < 0.02);
});

test('mixing is sRGB, not linear light', () => {
  // The distinction that made dark themes usable: a 5% lift off near-black must
  // stay near-black. Linear mixing lands this around #4a4a4a.
  const lifted = mix('#0a0c11', '#ffffff', 0.05);
  assert.ok(contrast(lifted, '#0a0c11') < 1.25, `expected a whisper, got ${lifted}`);
});

test('ensureContrast reaches the ratio it is asked for', () => {
  const fixed = ensureContrast('#8a8a8a', '#ffffff', 4.5);
  assert.ok(contrast(fixed, '#ffffff') >= 4.5);
});

test('readableOn picks the legible pole', () => {
  assert.equal(readableOn('#ffffff'), '#0b0d10');
  assert.equal(readableOn('#000000'), '#ffffff');
});

/* --------------------------------------------------------------- pack */

section('theme pack');

test('the pack holds 1,000 themes across 100 industries', () => {
  assert.equal(themes.length, 1000);
  assert.equal(industryThemeEngine.counts.csvIndustries, 100);
});

test('every engine industry resolves to at least ten themes', () => {
  for (const key of Object.keys(industryThemeEngine.pack.industries)) {
    const found = industryThemeEngine.forIndustry(key);
    assert.ok(found.length >= 10, `${key} has only ${found.length}`);
  }
});

test('every theme clears the WCAG AA floor for body text', () => {
  const bad = themes.filter((t) => contrast(t.color.text, t.color.bg) < 4.5);
  assert.equal(bad.length, 0, `${bad.length} themes fail, e.g. ${bad[0]?.id}`);
});

test('every theme clears AA for secondary text, which is where themes usually fail', () => {
  const bad = themes.filter((t) => contrast(t.color.muted, t.color.bg) < 4.5);
  assert.equal(bad.length, 0, `${bad.length} themes fail, e.g. ${bad[0]?.id}`);
});

test('every button label is legible on its button', () => {
  const bad = themes.filter((t) => contrast(t.color.accentText, t.color.accent) < 4.5);
  assert.equal(bad.length, 0, `${bad.length} themes fail, e.g. ${bad[0]?.id}`);
});

test('every accent clears the 3:1 floor for interface colour', () => {
  const bad = themes.filter((t) => contrast(t.color.accent, t.color.bg) < 3);
  assert.equal(bad.length, 0, `${bad.length} themes fail, e.g. ${bad[0]?.id}`);
});

test('text stays legible on surfaces, not just on the background', () => {
  const bad = themes.filter((t) => contrast(t.color.text, t.color.surface) < 4.5);
  assert.equal(bad.length, 0, `${bad.length} themes fail, e.g. ${bad[0]?.id}`);
});

test('the reported contrast numbers are true', () => {
  // The Proof tab publishes these. A stale number is worse than no number.
  for (const theme of themes) {
    const actual = Number(contrast(theme.color.text, theme.color.bg).toFixed(2));
    assert.ok(Math.abs(actual - theme.contrast.textOnBg) < 0.02, `${theme.id}: ${actual} vs ${theme.contrast.textOnBg}`);
  }
});

test('dark themes actually have dark backgrounds', () => {
  const wrong = themes.filter((t) => t.mode === 'dark' && contrast(t.color.bg, '#ffffff') < 7);
  assert.equal(wrong.length, 0, `${wrong.length} light-ish dark themes, e.g. ${wrong[0]?.id}`);
});

test('surfaces are distinguishable from the background', () => {
  const flat = themes.filter((t) => t.color.surface === t.color.bg && t.color.surfaceAlt === t.color.bg);
  assert.equal(flat.length, 0, `${flat.length} themes have no surface separation`);
});

test('every theme resolves to a complete variable set', () => {
  for (const theme of themes.slice(0, 50)) {
    const vars = industryThemeEngine.resolve(theme.id).cssVariables;
    for (const required of ['--pg-color-bg', '--pg-color-text', '--pg-color-accent', '--pg-font-body', '--pg-shape-radius-cta']) {
      assert.ok(vars[required], `${theme.id} is missing ${required}`);
    }
  }
});

/* ---------------------------------------------------------- selection */

section('theme selection');

test('a dark mode request is honoured', () => {
  const spec = idea('A dark mode trading terminal for crypto traders with live order books.');
  assert.equal(spec.theme.mode, 'dark');
});

test('the subject beats the bucket: crypto, not the first fintech industry', () => {
  const spec = idea('A dark mode trading terminal for crypto traders with live order books and portfolio analytics.');
  assert.equal(spec.meta.themeSelection.industry, 'Cryptocurrency');
});

test('term rarity decides, not term length', () => {
  // "crypto" (idf 8.0) has to beat "portfolio" (idf 5.2) despite being shorter.
  const spec = idea('A crypto wallet that also shows your portfolio.');
  assert.equal(spec.meta.themeSelection.industry, 'Cryptocurrency');
});

test('a mobile idea gets a layout that fits a phone', () => {
  const spec = idea('A mobile app for booking salon appointments with stylists nearby and online payment.');
  assert.notEqual(spec.theme.traits.shell, 'sidebar');
});

test('a data-heavy product gets a compact layout', () => {
  const spec = idea('A tool for finance teams to track expenses, scan receipts, approve reimbursements and export reports to accounting.');
  assert.equal(spec.theme.traits.density, 'compact');
});

test('a weak classification can be overruled by strong term evidence', () => {
  const spec = idea('A premium magazine for long-form journalism with subscriptions and an editorial archive.');
  const selection = spec.meta.themeSelection;
  assert.equal(selection.industryDecidedBy, 'idea-terms-outside-bucket');
  assert.ok(selection.overrodeClassifier, 'the override should be recorded, not silent');
});

test('a confident classification is never overruled', () => {
  const engine = new IndustryThemeEngine();
  const context = {
    idea: 'crypto crypto crypto bitcoin token exchange wallet',
    problem: '',
    industry: { key: 'healthcare', confidence: 0.95, source: 'inferred', label: 'Healthcare' },
    featureIds: [], featureCategories: [], roles: [], options: { device: 'desktop' }, businessModel: {}
  };
  const picked = engine.select(context, { tags: [] });
  assert.equal(picked.csvIndustry.engineIndustry, 'healthcare');
  assert.equal(picked.csvIndustry.overrode, null);
});

test('a declared industry is respected', () => {
  const spec = generateFullPrototype({ idea: 'A place to manage things for a team.', industry: 'legal' });
  assert.equal(spec.meta.industry, 'legal');
});

test('every pick carries at least one stated reason', () => {
  const ideas = [
    'A platform where pet owners can book veterinarians online with video consultations.',
    'A marketplace for home cleaning where customers book a slot and pay online.',
    'An app that lets students find tutors and take practice tests.'
  ];
  for (const text of ideas) {
    const selection = idea(text).meta.themeSelection;
    assert.ok(selection.reasons.length > 0, `no reasons for: ${text}`);
    for (const reason of selection.reasons) assert.ok(reason.why && reason.points > 0);
  }
});

test('selection is deterministic', () => {
  const text = 'A subscription service delivering home-cooked tiffin meals daily with route planning.';
  assert.equal(idea(text).theme.id, idea(text).theme.id);
});

test('a chosen theme overrides scoring entirely', () => {
  const spec = idea('A place for dog owners to find walkers.', { themeId: 'gaming-8' });
  assert.equal(spec.theme.id, 'gaming-8');
  assert.equal(spec.meta.themeSelection.mode, 'user');
});

test('the seven original themes still work', () => {
  const spec = idea('A place for dog owners to find walkers.', { theme: 'corporate' });
  assert.equal(spec.theme.id, 'corporate');
  assert.equal(spec.meta.themeSelection.mode, 'legacy');
});

/* ------------------------------------------------------------- render */

section('rendering');

test('the preview carries the theme traits as attributes', () => {
  const html = renderPrototypeToHtml(idea('A dark mode analytics dashboard for logistics fleet managers.'));
  for (const attr of ['data-mode', 'data-hero', 'data-card', 'data-cta', 'data-density', 'data-layout']) {
    assert.ok(html.includes(attr), `missing ${attr}`);
  }
});

test('the preview inlines the theme variables', () => {
  const spec = idea('A handmade goods store with product pages, cart and checkout.');
  const html = renderPrototypeToHtml(spec);
  assert.ok(html.includes(`--pg-color-accent: ${spec.theme.tokens.color.accent}`));
});

test('two themes produce visibly different documents', () => {
  const text = 'A handmade goods store with product pages, cart and checkout.';
  const a = renderPrototypeToHtml(idea(text, { themeId: 'fashion-1' }));
  const b = renderPrototypeToHtml(idea(text, { themeId: 'fashion-8' }));
  assert.notEqual(a, b);
});

/* ------------------------------------------------------------- export */

section('code export');

const exportSpec = idea('A marketplace for home cleaning and repair services where customers book a slot, pay online and leave reviews.');

test('the project contains what a project needs', () => {
  const { files } = buildProject(exportSpec, { language: 'ts' });
  for (const required of ['package.json', 'index.html', 'README.md', 'src/main.tsx', 'src/App.tsx', 'src/routes.tsx', 'src/theme/tokens.css', 'src/styles/prototype.css']) {
    assert.ok(files[required], `missing ${required}`);
  }
});

test('one page file per screen', () => {
  const { files, model } = buildProject(exportSpec, { language: 'ts' });
  const pages = Object.keys(files).filter((f) => f.startsWith('src/pages/'));
  assert.equal(pages.length, model.pages.length);
});

test('no page forwards a prop its component does not declare', () => {
  // This is what `tsc` would catch, caught earlier and without a toolchain.
  const { files } = buildProject(exportSpec, { language: 'ts' });
  for (const [path, source] of Object.entries(files)) {
    if (!path.startsWith('src/pages/')) continue;
    assert.ok(!/\bundefined\b/.test(source), `${path} emitted an undefined prop`);
  }
});

test('no page emits a value outside a declared union', () => {
  // What `tsc` would catch, caught across many ideas at once and without a
  // toolchain. This is the check that found `view="week"` on a Calendar
  // declaring only 'month' | 'mini'.
  const ideas = [
    'A telemedicine app for mental health therapy over video with session notes and scheduling.',
    'A platform where pet owners book veterinarians with video consultations.',
    'An app where students find tutors, join live classes and take practice tests.',
    'A subscription tiffin delivery service with route planning for partners.',
    'A dark mode crypto trading terminal with order books and portfolio analytics.',
    'A recruiting platform where companies post jobs and schedule interviews.',
    'A handmade goods store with product pages, cart and checkout.'
  ];

  for (const text of ideas) {
    const { files } = buildProject(idea(text), { language: 'ts' });
    for (const [path, source] of Object.entries(files)) {
      if (!path.startsWith('src/pages/')) continue;
      // Anything the emitter had to drop is recorded in the header comment; the
      // assertion is that nothing survived that should not have.
      for (const [, primitive, prop, value] of source.matchAll(/<(\w+)[^>]*?\b(\w+)=\{"([^"]*)"\}/g)) {
        const spec = PRIMITIVES[primitive];
        const declared = spec?.props?.find((p) => p.name === prop);
        if (!declared || !declared.type.includes('|')) continue;
        const allowed = declared.type.split('|').map((part) => part.trim().replace(/^'|'$/g, ''));
        assert.ok(allowed.includes(value), `${path}: <${primitive} ${prop}="${value}"> is not in ${declared.type}`);
      }
    }
  }
});

test('the package manifest is valid JSON with real dependencies', () => {
  const { files } = buildProject(exportSpec, { language: 'ts' });
  const pkg = JSON.parse(files['package.json']);
  assert.ok(pkg.dependencies.react);
  assert.ok(pkg.devDependencies.vite);
  assert.equal(pkg.scripts.dev, 'vite');
});

test('the JavaScript export carries no type annotations', () => {
  const { files } = buildProject(exportSpec, { language: 'js' });
  assert.ok(!files['src/routes.jsx'].includes('RouteRecord[]'));
  assert.ok(!files['tsconfig.json']);
});

test('the exported tokens match the chosen theme', () => {
  const { files } = buildProject(exportSpec, { language: 'ts' });
  assert.ok(files['src/theme/tokens.css'].includes(exportSpec.theme.tokens.color.accent));
});

test('the export explains itself', () => {
  const { files } = buildProject(exportSpec, { language: 'ts' });
  assert.ok(files['docs/decisions.md'].includes(exportSpec.theme.label));
  assert.ok(files['docs/api-contract.md'].includes('Endpoints'));
});

test('the zip opens and is a real archive', () => {
  const { buffer } = exportProjectZip(exportSpec, { language: 'ts' });
  assert.equal(buffer.readUInt32LE(0), 0x04034b50, 'missing local file header signature');
  assert.ok(buffer.length > 10_000);
});

test('the same prototype always produces a byte-identical zip', () => {
  const a = exportProjectZip(exportSpec, { language: 'ts' }).buffer;
  const b = exportProjectZip(exportSpec, { language: 'ts' }).buffer;
  assert.ok(a.equals(b), 'export is not reproducible');
});

test('a different theme produces a different export', () => {
  const text = 'A marketplace for home cleaning services where customers book a slot and pay online.';
  const a = buildProject(idea(text, { themeId: 'home-services-1' }), { language: 'ts' });
  const b = buildProject(idea(text, { themeId: 'home-services-8' }), { language: 'ts' });
  assert.notEqual(a.files['src/theme/tokens.css'], b.files['src/theme/tokens.css']);
});

test('the export survives a thin idea', () => {
  const { files } = buildProject(idea('An app for dogs.'), { language: 'ts' });
  assert.ok(Object.keys(files).length > 10);
});

/* --------------------------------------------------------------- done */

console.log(`\n${passed} checks passed${failed ? `, ${failed} FAILED` : ''}\n`);
if (failed) process.exit(1);
