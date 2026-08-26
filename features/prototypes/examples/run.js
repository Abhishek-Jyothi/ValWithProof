import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrototypeGenerator, renderPrototypeToHtml } from '../src/index.js';
import { SAMPLE_IDEAS } from './sample-ideas.js';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = join(here, 'output');
mkdirSync(outDir, { recursive: true });

const generator = new PrototypeGenerator();
const index = [];

for (const sample of SAMPLE_IDEAS) {
  const spec = generator.generate(sample.signals, sample.options || {});
  const slug = sample.id;

  writeFileSync(join(outDir, `${slug}.spec.json`), JSON.stringify(spec, null, 2));
  writeFileSync(join(outDir, `${slug}.preview.html`), renderPrototypeToHtml(spec));

  index.push({
    id: slug,
    idea: sample.signals.idea,
    template: spec.meta.templateId,
    theme: spec.theme.id,
    screens: spec.screens.length,
    features: spec.meta.features.length,
    flows: spec.flows.flows.length,
    valid: spec.validation.valid,
    warnings: spec.validation.warnings.length
  });

  console.log(
    `${slug.padEnd(22)} template=${spec.meta.templateId.padEnd(16)} screens=${String(spec.screens.length).padStart(2)} ` +
      `features=${String(spec.meta.features.length).padStart(2)} flows=${spec.flows.flows.length} valid=${spec.validation.valid}`
  );
  if (spec.validation.errors.length) console.log('   errors:', spec.validation.errors);
}

writeFileSync(join(outDir, 'index.json'), JSON.stringify(index, null, 2));
console.log(`\nWrote ${index.length * 2 + 1} files to examples/output/`);
