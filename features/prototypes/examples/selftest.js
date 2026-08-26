import assert from 'node:assert/strict';
import { PrototypeGenerator, featureRegistry, templateRegistry, themeEngine, validatePrototype, renderPrototypeToHtml } from '../src/index.js';
import { KNOWN_COMPONENTS } from '../src/renderers/aliases.js';
import { SAMPLE_IDEAS } from './sample-ideas.js';
import { stableStringify } from '../src/core/utils.js';
import archetypes from '../src/screens/archetypes.json' with { type: 'json' };
import sections from '../src/screens/sections.json' with { type: 'json' };

const generator = new PrototypeGenerator();
let checks = 0;
const ok = (label, fn) => {
  fn();
  checks++;
  console.log(`  ok  ${label}`);
};

console.log('registry');
ok(`feature map has ${featureRegistry.all().length} features (>= 100)`, () => assert.ok(featureRegistry.all().length >= 100));
ok('feature ids are unique', () => assert.equal(new Set(featureRegistry.all().map((f) => f.id)).size, featureRegistry.all().length));
ok('11 concrete templates', () => assert.equal(templateRegistry.ids().length, 11));
ok('every template resolves against base', () => {
  for (const id of templateRegistry.ids()) {
    const template = templateRegistry.resolve(id);
    assert.ok(template.screens.length >= 10, `${id} should inherit at least ten screens`);
    assert.ok(template.vocabulary.entity, `${id} must define vocabulary`);
    assert.ok(themeEngine.ids().includes(template.theme), `${id} points at an unknown theme`);
  }
});
ok('every component name in the content layer is renderable', () => {
  const used = new Map();
  const note = (name, where) => name && used.set(name, where);
  for (const feature of featureRegistry.all()) for (const i of feature.inject || []) note(i.component, `feature:${feature.id}`);
  for (const [name] of Object.entries(sections)) note(sections[name].type, `section:${name}`);
  for (const [shape, archetype] of Object.entries(archetypes)) {
    for (const nodes of Object.values(archetype.nodes)) {
      for (const node of nodes) {
        note(node.type, `archetype:${shape}`);
        for (const child of node.children || []) note(child.type, `archetype:${shape}`);
      }
    }
  }
  for (const id of templateRegistry.ids()) {
    const template = templateRegistry.resolve(id);
    for (const [screen, override] of Object.entries(template.screenOverrides || {})) {
      for (const widget of override.widgets || []) note(widget, `template:${id}:${screen}`);
      for (const section of override.sections || []) note(section, `template:${id}:${screen}`);
    }
  }
  for (const [name, where] of used) assert.ok(KNOWN_COMPONENTS.has(name), `${where} emits unknown component "${name}"`);
});

console.log('\ngeneration');
for (const sample of SAMPLE_IDEAS) {
  const spec = generator.generate(sample.signals, sample.options || {});
  ok(`${sample.id}: valid spec (${spec.screens.length} screens, template ${spec.meta.templateId})`, () => {
    const result = validatePrototype(spec, { knownComponents: KNOWN_COMPONENTS });
    assert.deepEqual(result.errors, [], `validation errors: ${result.errors.join('; ')}`);
    assert.ok(spec.screens.length >= 10, 'a prototype should always cover at least the ten baseline screens');
    assert.ok(spec.flows.flows.length >= 1, 'at least one user flow');
    assert.ok(spec.sitemap.routes.length === spec.screens.length, 'sitemap covers every screen');
  });

  ok(`${sample.id}: deterministic`, () => {
    const again = generator.generate(sample.signals, sample.options || {});
    assert.equal(stableStringify(spec), stableStringify(again));
  });

  ok(`${sample.id}: html export renders`, () => {
    const html = renderPrototypeToHtml(spec);
    assert.ok(html.startsWith('<!doctype html>'));
    assert.ok(!html.includes('undefined'), 'no undefined values leaked into the markup');
  });
}

console.log('\nedge cases');
ok('empty input still produces a prototype', () => {
  const spec = generator.generate({});
  assert.ok(spec.screens.length >= 10);
  assert.ok(spec.meta.warnings.length > 0, 'and warns about the thin input');
});
ok('explicit template and theme overrides win', () => {
  const spec = generator.generate({ idea: 'A tool for tracking gym workouts', industry: 'fitness' }, { templateId: 'ai-tool', theme: 'dark' });
  assert.equal(spec.meta.templateId, 'ai-tool');
  assert.equal(spec.theme.id, 'dark');
});
ok('unmapped features degrade to a synthesized screen', () => {
  const spec = generator.generate({ idea: 'A platform for community seed banks', coreFeatures: ['heirloom germination lineage'] });
  assert.ok(spec.screens.some((s) => s.id === 'heirloom-germination-lineage'), 'unmapped feature still becomes a screen');
});
ok('near-miss feature phrases resolve through aliases', () => {
  const spec = generator.generate({ idea: 'A tool for shops', coreFeatures: ['in-app chat for buyers', 'stock levels'] });
  assert.ok(spec.meta.features.includes('chat'));
  assert.ok(spec.meta.features.includes('inventory-management'));
});

console.log(`\n${checks} checks passed`);
