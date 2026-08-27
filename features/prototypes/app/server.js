/**
 * ValWithProof — prototype generator web app.
 *
 * Zero dependencies, same as the engine: node:http only, no Express, no build step.
 * Run with `npm start`, then open http://localhost:4000
 *
 *   POST /api/prototype                    { idea, themeId? } -> summary JSON (spec cached server-side)
 *   GET  /api/prototype/:buildId           full spec JSON
 *   GET  /api/prototype/:buildId/preview   self-contained HTML (loaded into the iframe)
 *   GET  /api/prototype/:buildId/download/html  the same HTML, as a download
 *   GET  /api/prototype/:buildId/download/zip   a runnable React + Vite project
 *   GET  /api/themes/:industry             the themes for one CSV industry, with full tokens
 *   GET  /api/themes                       the gallery index: every theme, swatch-sized
 *   GET  /api/examples                     starter ideas for the quick-fill chips
 */

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderPrototypeToHtml } from '../src/index.js';
import { generateFullPrototype } from '../src/pipeline/index.js';
import { MODEL_INFO } from '../src/normalize/IndustryModel.js';
import { industryThemeEngine, THEME_PACK_INFO } from '../src/theme/IndustryThemeEngine.js';
import { exportProjectZip } from '../src/export/ProjectExporter.js';

const here = dirname(fileURLToPath(import.meta.url));
const publicDir = join(here, 'public');
const PORT = Number(process.env.PORT || 4000);
/* Bound to every interface when this is run on its own, and to loopback when
   the gateway starts it — see the note in gateway/supervisor.js. Listening
   without a host is what let a hosting platform mistake this for the public
   server and route the whole product into it. */
const HOST = process.env.HOST || '0.0.0.0';
const MAX_IDEA_LENGTH = 4000;
const CACHE_LIMIT = 50;

/**
 * buildId -> { spec, html }. buildId is a hash of the extracted signals, so the
 * same idea never regenerates. Insertion-ordered Map doubles as a tiny LRU.
 */
const cache = new Map();

function remember(buildId, entry) {
  cache.delete(buildId);
  cache.set(buildId, entry);
  while (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value);
  return entry;
}

const EXAMPLES = [
  'A platform where pet owners can book veterinarians online, with video consultations and pet medical history.',
  'An app that lets students find tutors, join live video classes, take practice tests and track their progress.',
  'A marketplace for home cleaning and repair services where customers book a slot, pay online and leave reviews.',
  'A tool for small teams to track expenses, scan receipts, approve reimbursements and export reports to accounting.',
  'A subscription service delivering home-cooked tiffin meals daily, with route planning for delivery partners.',
  'A workspace where researchers upload papers, ask questions of them and get cited answers with saved collections.'
];

// ---------------------------------------------------------------- generation

/**
 * `themeId` is part of the cache key, not just the build.
 *
 * Two prototypes from the same idea under different themes are different
 * artifacts — different tokens, different traits, a different exported project
 * — so they cannot share a cache slot. Keying on both means picking a theme in
 * the gallery and picking it again a minute later is one generation, not two.
 */
function cacheKey(buildId, themeId) {
  return themeId ? `${buildId}~${themeId}` : buildId;
}

function buildPrototype(idea, themeId) {
  // The combined pipeline: template screens plus the evidence-backed blueprint.
  const spec = generateFullPrototype({ idea }, themeId ? { themeId } : {});
  const html = renderPrototypeToHtml(spec);
  return remember(cacheKey(spec.buildId, themeId), { spec, html, themeId: themeId || null });
}

/**
 * Everything the browser needs to render the theme *and* to justify it.
 *
 * `cssVariables` travels with the summary on purpose. It is a few hundred bytes
 * and it is what makes switching themes in the gallery instantaneous — the page
 * writes the variables onto the iframe and the preview restyles, with no
 * regeneration and no round trip.
 */
function themeSummary(theme, selection) {
  return {
    id: theme.id,
    label: theme.label || theme.id,
    mode: theme.mode,
    industry: theme.industry || null,
    traits: theme.traits || null,
    provenance: theme.provenance || null,
    contrast: theme.contrast || null,
    fonts: theme.fonts || null,
    cssVariables: theme.cssVariables,
    selection: selection || null
  };
}

/** The engine returns ~250KB of spec; the browser only needs the headline facts. */
function summarise(spec, previewId = spec.buildId) {
  return {
    buildId: spec.buildId,
    previewId,
    theme: themeSummary(spec.theme, spec.meta.themeSelection),
    productName: spec.meta.productName,
    template: { id: spec.meta.templateId, label: spec.meta.templateLabel, reasons: spec.meta.templateReasons || [] },
    industry: spec.meta.industry,
    industryConfidence: spec.meta.industryConfidence,
    industryDecidedBy: spec.meta.industryDecidedBy,
    industryModel: spec.meta.industryModel,
    businessModel: spec.meta.businessModel,
    platform: spec.meta.platform,
    device: spec.meta.device,
    personas: spec.meta.personas || [],
    features: spec.meta.features || [],
    counts: {
      screens: spec.screens.length,
      screensFromTemplate: spec.meta.screensFromTemplate,
      screensFromIntelligence: spec.meta.screensFromIntelligence,
      flows: spec.flows.flows.length,
      features: (spec.meta.features || []).length,
      routes: (spec.sitemap?.routes || []).length,
      rules: spec.trace.length,
      entities: (spec.entities || []).length,
      apis: (spec.blueprint?.apis || []).length
    },
    screens: spec.screens.map((s) => ({
      id: s.id,
      title: s.title,
      route: s.route,
      shape: s.shape,
      persona: s.persona,
      public: s.public,
      goal: s.meta?.goal || '',
      sources: s.meta?.sources || [],
      origin: s.meta?.origin || 'template',
      confidence: s.meta?.confidence
    })),
    flows: spec.flows.flows.map((f) => ({
      id: f.id,
      label: f.label,
      persona: f.persona,
      source: f.source,
      steps: (f.steps || []).map((st) => ({ screen: st.screen, label: st.label, route: st.route }))
    })),
    navigation: {
      primary: (spec.navigation.primary || []).map((n) => n.label).filter(Boolean),
      footer: (spec.navigation.footer || []).flatMap((g) => g.items || []).map((n) => n.label).filter(Boolean)
    },
    entities: (spec.entities || []).map((e) => ({
      id: e.id, label: e.label, origin: e.origin,
      fields: e.fields || [], confidence: e.confidence, why: e.why
    })),
    blueprint: spec.blueprint,
    evidence: spec.evidence,
    trace: spec.trace,
    warnings: [...(spec.meta.warnings || []), ...(spec.validation.warnings || [])],
    validation: spec.validation
  };
}

// -------------------------------------------------------------------- http

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml'
};

function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'cache-control': 'no-store', ...headers });
  res.end(body);
}

function sendJson(res, status, payload) {
  send(res, status, JSON.stringify(payload), { 'content-type': MIME['.json'] });
}

function readBody(req, limit = 64 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(new Error('Request body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function serveStatic(res, pathname) {
  const rel = normalize(pathname === '/' ? 'index.html' : pathname).replace(/^(\.\.[/\\])+/, '');
  const file = join(publicDir, rel);
  if (!file.startsWith(publicDir)) return send(res, 403, 'Forbidden');
  try {
    const body = await readFile(file);
    return send(res, 200, body, { 'content-type': MIME[extname(file)] || 'application/octet-stream' });
  } catch {
    return send(res, 404, 'Not found');
  }
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const path = url.pathname;

  try {
    if (req.method === 'GET' && path === '/api/examples') {
      return sendJson(res, 200, { examples: EXAMPLES });
    }

    if (req.method === 'GET' && path === '/api/model') {
      return sendJson(res, 200, { ...MODEL_INFO, themePack: THEME_PACK_INFO });
    }

    // The gallery index. Swatch-sized records for all 1,000 themes — about
    // 190KB, which is small enough to send once and filter in the browser, and
    // far cheaper than a round trip per keystroke in the filter box.
    if (req.method === 'GET' && path === '/api/themes') {
      const industry = url.searchParams.get('industry');
      const source = industry
        ? industryThemeEngine.forCsvIndustry(industry)
        : Object.values(industryThemeEngine.themes);
      return sendJson(res, 200, {
        counts: THEME_PACK_INFO.counts,
        facets: THEME_PACK_INFO.facets,
        themes: source.map((theme) => industryThemeEngine.summarise(theme))
      });
    }

    // Full tokens for a set of themes. The app fetches the detected industry's
    // ten up front so the first few switches are instant, then fetches on
    // demand for anything else.
    const themeMatch = path.match(/^\/api\/themes\/([A-Za-z0-9_-]+)$/);
    if (req.method === 'GET' && themeMatch) {
      const id = themeMatch[1];
      const resolved = industryThemeEngine.resolve(id);
      if (!resolved) return sendJson(res, 404, { error: `No theme "${id}".` });
      return sendJson(res, 200, themeSummary(resolved, null));
    }

    if (req.method === 'POST' && path === '/api/prototype') {
      const raw = await readBody(req);
      let payload;
      try {
        payload = JSON.parse(raw || '{}');
      } catch {
        return sendJson(res, 400, { error: 'Body must be JSON.' });
      }

      const idea = String(payload.idea || '').trim();
      if (idea.length < 12) {
        return sendJson(res, 400, { error: 'Describe the idea in a sentence or two (at least 12 characters).' });
      }
      if (idea.length > MAX_IDEA_LENGTH) {
        return sendJson(res, 400, { error: `Idea is too long (max ${MAX_IDEA_LENGTH} characters).` });
      }

      const themeId = payload.themeId && industryThemeEngine.has(payload.themeId) ? payload.themeId : null;
      const started = process.hrtime.bigint();
      const { spec } = buildPrototype(idea, themeId);
      const ms = Number(process.hrtime.bigint() - started) / 1e6;

      const summary = summarise(spec, cacheKey(spec.buildId, themeId));
      summary.generatedInMs = Number(ms.toFixed(1));
      console.log(
        `generated ${summary.buildId} template=${summary.template.id} theme=${summary.theme.id} screens=${summary.counts.screens} in ${summary.generatedInMs}ms`
      );
      return sendJson(res, 200, summary);
    }

    const previewMatch = path.match(/^\/api\/prototype\/([A-Za-z0-9_~-]+)\/preview$/);
    if (req.method === 'GET' && previewMatch) {
      const entry = cache.get(previewMatch[1]);
      if (!entry) return send(res, 404, 'Prototype expired — generate it again.');
      return send(res, 200, entry.html, { 'content-type': MIME['.html'] });
    }

    /* ------------------------------------------------------------ downloads */

    const downloadMatch = path.match(/^\/api\/prototype\/([A-Za-z0-9_~-]+)\/download\/(html|zip)$/);
    if (req.method === 'GET' && downloadMatch) {
      const [, id, format] = downloadMatch;
      const entry = cache.get(id);
      if (!entry) return send(res, 404, 'Prototype expired — generate it again.');

      const slug = entry.spec.meta.productName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

      // One file, no build step, opens by double-clicking. The same bytes the
      // iframe is already showing, so what downloads is exactly what was
      // reviewed — no second render path to disagree with the first.
      if (format === 'html') {
        return send(res, 200, entry.html, {
          'content-type': MIME['.html'],
          'content-disposition': `attachment; filename="${slug}-prototype.html"`
        });
      }

      const language = url.searchParams.get('language') === 'js' ? 'js' : 'ts';
      const framework = url.searchParams.get('framework') || 'react-vite';
      const started = process.hrtime.bigint();
      const { buffer, filename, fileCount } = exportProjectZip(entry.spec, { language, framework });
      const ms = Number(process.hrtime.bigint() - started) / 1e6;
      console.log(`exported ${filename} (${fileCount} files, ${(buffer.length / 1024).toFixed(0)}KB) in ${ms.toFixed(0)}ms`);

      return send(res, 200, buffer, {
        'content-type': 'application/zip',
        'content-length': String(buffer.length),
        'content-disposition': `attachment; filename="${filename}"`
      });
    }

    const specMatch = path.match(/^\/api\/prototype\/([A-Za-z0-9_~-]+)$/);
    if (req.method === 'GET' && specMatch) {
      const entry = cache.get(specMatch[1]);
      if (!entry) return sendJson(res, 404, { error: 'Prototype expired — generate it again.' });
      return send(res, 200, JSON.stringify(entry.spec, null, 2), {
        'content-type': MIME['.json'],
        'content-disposition': `attachment; filename="${specMatch[1]}.spec.json"`
      });
    }

    if (req.method === 'GET' || req.method === 'HEAD') return serveStatic(res, path);
    return send(res, 405, 'Method not allowed');
  } catch (error) {
    console.error(error);
    return sendJson(res, 500, { error: error.message || 'Generation failed.' });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`\n  ValWithProof prototype generator`);
  console.log(`  http://localhost:${PORT}\n`);
});
