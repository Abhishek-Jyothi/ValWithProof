/* ValWithProof prototype generator — frontend. No framework, no build step. */

const $ = (id) => document.getElementById(id);

/* Where this app is mounted — its own root when opened directly, /f/prototypes/
   when the product gateway proxies it. Every absolute path below goes through
   at(), because a leading slash means "the origin's root" and that stopped
   being this app the moment anything served it under a prefix. */
const MOUNT = document.baseURI.replace(/\/[^/]*$/, '');
const at = (path) => (path.startsWith('/') ? MOUNT + path : path);
const errorEl = $('error');
const loadingEl = $('loading');
const resultEl = $('result');

const esc = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// ----------------------------------------------------------- the idea

/**
 * One idea, collected once.
 *
 * This used to own a textarea, an examples rail and a live-regenerate loop that
 * rebuilt the prototype as you typed. All of that belonged to a page where the
 * idea was entered here. It is now entered once on the ValWithProof home page
 * and arrives as ?idea=, so this app reads it and builds immediately.
 */
const params = new URLSearchParams(window.location.search);
const IDEA = (params.get('idea') || '').trim();
const SHELL_HOME = params.get('home') || '/';

/* `embed=1` means the ValWithProof product shell is already drawing a header
   above this document, so ours would be the second one on screen. Hide it and
   keep the one thing on it that is information rather than chrome — the "no
   LLM at runtime" badge — by moving it into the page. Opened on its own port
   the flag is absent and the header renders as built. */
const EMBED = params.get('embed') === '1';
if (EMBED) {
  document.body.classList.add('embed');
  const badge = document.getElementById('modelBadge');
  const composer = document.querySelector('.composer');
  if (badge && composer) composer.prepend(badge);
}

$('changeIdea').href = SHELL_HOME;
$('ideaText').textContent =
  IDEA || 'No idea yet. Write one on the ValWithProof home page and the prototype builds itself here.';
if (!IDEA) $('changeIdea').textContent = 'Write your idea';

fetch(at('/api/model'))
  .then((r) => r.json())
  .then((m) => {
    $('modelBadge').textContent =
      `Deterministic · classifier ${(m.accuracy * 100).toFixed(0)}% vs keywords ${(m.baseline.accuracy * 100).toFixed(0)}%`;
    $('modelBadge').title =
      `${m.algorithm}\n${m.terms} terms · ${m.classes.length} classes · override above ${m.threshold} confidence`;
  })
  .catch(() => {});

// ------------------------------------------------------------ generate

/**
 * Every request still carries an AbortController. The live-typing loop is gone,
 * but switching themes in the gallery regenerates, and a slow response from the
 * theme you clicked two swaps ago must never overwrite the one you are looking
 * at now.
 */
let inFlight = null;

/** The prototype currently on screen, and the theme it is wearing. */
let current = null;

/** Set when the preview has already been restyled in place by a theme swap. */
let suppressPreviewReload = false;

async function generate({ live = false, themeId = null } = {}) {
  const idea = IDEA;
  errorEl.hidden = true;

  if (idea.length < 12) {
    if (live) return;
    errorEl.textContent = idea
      ? 'That idea is too short to build from. Describe it in a sentence or two on the home page.'
      : 'No idea yet. Write one on the ValWithProof home page.';
    errorEl.hidden = false;
    return;
  }

  // A theme swap replaces what is already on screen, so blanking the panel and
  // showing a spinner would make the page flicker on every swap. Only the first
  // build gets the full loading treatment.
  const firstRun = !current;
  if (!live || firstRun) {
    loadingEl.hidden = false;
    if (firstRun) resultEl.hidden = true;
  }
  document.body.classList.toggle('is-regenerating', live && !firstRun);

  inFlight?.abort();
  const controller = new AbortController();
  inFlight = controller;

  try {
    const res = await fetch(at('/api/prototype'), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ idea, themeId }),
      signal: controller.signal
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Generation failed.');
    render(data);
  } catch (err) {
    if (err.name === 'AbortError') return; // superseded by a newer theme swap
    errorEl.textContent = err.message;
    errorEl.hidden = false;
  } finally {
    if (inFlight === controller) inFlight = null;
    loadingEl.hidden = true;
    document.body.classList.remove('is-regenerating');
  }
}

/* Build on arrival. There is nothing to wait for — the idea is already here and
   the engine answers in about 15 ms with no network call. */
if (IDEA) generate();

// -------------------------------------------------------------- render

function render(data) {
  const previousPreview = current?.previewId;
  current = data;

  const stat = (k, v, sub) => `<div class="stat"><div class="k">${k}</div><div class="v">${esc(v)}${sub ? ` <small>${esc(sub)}</small>` : ''}</div></div>`;

  $('stats').innerHTML = [
    stat('Template', data.template.label || data.template.id, data.template.id),
    stat('Screens', data.counts.screens),
    stat('Features detected', data.counts.features),
    stat('User flows', data.counts.flows),
    stat('Theme', data.theme.label || data.theme.id, data.theme.selection?.industry || ''),
    stat('Generated in', `${data.generatedInMs}ms`, 'no network')
  ].join('');

  // Reload the iframe only when the markup actually changed. A theme swap that
  // was already painted in place is the common case, and reloading for it would
  // replace an instant change with a visible flash for no gain.
  const base = at(`/api/prototype/${data.previewId}`);
  if (previousPreview !== data.previewId && !suppressPreviewReload) $('preview').src = `${base}/preview`;
  suppressPreviewReload = false;

  $('openTab').href = `${base}/preview`;
  $('downloadSpec').href = base;
  $('dlHtml').href = `${base}/download/html`;
  $('dlZipTs').href = `${base}/download/zip?language=ts`;
  $('dlZipJs').href = `${base}/download/zip?language=js`;

  renderThemePanel(data);

  renderScreenNav(data);

  $('screensList').innerHTML = data.screens
    .map(
      (s) => `
      <div class="card${s.origin === 'intelligence' ? ' card-intel' : ''}">
        <h4>${esc(s.title)}</h4>
        <div class="route">${esc(s.route)}</div>
        ${s.goal ? `<p class="goal">${esc(s.goal)}</p>` : ''}
        <div class="tags">
          <span class="tag">${esc(s.shape)}</span>
          <span class="tag">${esc(s.persona)}</span>
          <span class="tag ${s.public ? 'pub' : ''}">${s.public ? 'public' : 'auth'}</span>
          ${s.origin === 'intelligence'
            ? `<span class="tag intel">from evidence ${Math.round((s.confidence || 0) * 100)}%</span>`
            : ''}
        </div>
      </div>`
    )
    .join('');

  renderBlueprint(data);

  $('flowsList').innerHTML = data.flows
    .map(
      (f) => `
      <div class="flow">
        <h4>${esc(f.label)}</h4>
        <div class="src">${esc(f.source || '')} · ${esc(f.persona)}</div>
        <div class="steps">
          ${f.steps
            .map((st) => `<div class="step">${esc(st.label)}<small>${esc(st.route || '')}</small></div>`)
            .join('<span class="arrow">→</span>')}
        </div>
      </div>`
    )
    .join('');

  const block = (title, inner) => `<div class="proof-block"><h4>${title}</h4>${inner}</div>`;

  // How the industry was decided, and what the classifier thought either way.
  const m = data.industryModel;
  const decided = data.industryDecidedBy || 'unknown';
  const verdict = {
    'model-above-threshold': ['model', 'The trained classifier was confident enough to decide.'],
    'lexicon-keyword-hit': ['lexicon', 'Keyword match won — the model was below its confidence threshold.'],
    'lexicon-owns-uncovered-class': ['lexicon', 'No training data exists for this industry, so the keyword rule decides.'],
    'model-low-confidence-fallback': ['model (low)', 'No keyword matched, so the classifier’s best guess was used.'],
    'declared': ['declared', 'You named the industry explicitly.'],
    'unknown': ['none', 'No evidence found — template scoring decided downstream.']
  }[decided] || ['—', ''];

  const bars = m
    ? m.top
        .map(
          (t) => `<div class="bar-row"><span class="bar-label">${esc(t.key)}</span>
            <span class="bar"><i style="width:${(t.p * 100).toFixed(1)}%"></i></span>
            <span class="bar-val">${(t.p * 100).toFixed(1)}%</span></div>`
        )
        .join('')
    : '<p class="goal">The text contained no vocabulary the model recognises.</p>';

  $('proofList').innerHTML = [
    block(
      'Industry decision',
      `<div class="verdict"><span class="pill">${esc(verdict[0])}</span>
        <strong>${esc(data.industry || 'unresolved')}</strong>
        <span class="goal">${esc(verdict[1])}</span></div>
       <div class="bars">${bars}</div>
       <p class="goal">Decision rule: <code>${esc(decided)}</code></p>`
    ),
    block(
      'What was inferred',
      `<pre>${esc(
        JSON.stringify(
          {
            buildId: data.buildId,
            productName: data.productName,
            industry: data.industry,
            industryConfidence: data.industryConfidence,
            businessModel: data.businessModel,
            platform: data.platform,
            personas: (data.personas || []).map((p) => p.label || p),
            template: data.template.id,
            templateReasons: data.template.reasons
          },
          null,
          2
        )
      )}</pre>`
    ),
    block('Features detected', `<div class="tags">${data.features.map((f) => `<span class="tag">${esc(f)}</span>`).join('')}</div>`),
    block('Decision trace', `<pre>${esc(JSON.stringify(data.trace, null, 2))}</pre>`),
    data.warnings.length
      ? block('Warnings', `<ul class="warn-list">${data.warnings.map((w) => `<li>${esc(typeof w === 'string' ? w : JSON.stringify(w))}</li>`).join('')}</ul>`)
      : block('Validation', `<pre>valid: ${data.validation.valid} · errors: ${data.validation.errors.length} · warnings: 0</pre>`)
  ].join('');

  resultEl.hidden = false;
  resultEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ----------------------------------------------------------- blueprint

/**
 * What sits behind the wireframe: entities, APIs, integrations and events, each
 * with the evidence that put it there. This is the half the template engine
 * cannot produce on its own.
 */
function renderBlueprint(data) {
  const bp = data.blueprint || {};
  const block = (title, inner, note = '') =>
    `<div class="proof-block"><h4>${title}</h4>${note ? `<p class="goal">${esc(note)}</p>` : ''}${inner}</div>`;

  const why = (r) => {
    const w = r.why || {};
    if (w.source === 'rule') return `rule: ${esc((w.rules || []).join(', '))}`;
    const n = w.neighbours?.length ? esc(w.neighbours.join(', ')) : 'comparable products';
    return `${w.support || 0}/${w.outOf || 0} · ${n}${w.rules?.length ? ` + rule` : ''}`;
  };

  const list = (items, render) =>
    items?.length
      ? `<div class="bp-rows">${items.map(render).join('')}</div>`
      : '<p class="goal">Nothing recommended — no comparable product covers this.</p>';

  const row = (key, meta, conf, reason) => `
    <div class="bp-row">
      <div class="bp-key">${esc(key)}</div>
      <div class="bp-meta">${esc(meta)}</div>
      <div class="bp-why">${reason}</div>
      <div class="bp-conf">${Math.round((conf || 0) * 100)}%</div>
    </div>`;

  const entities = (data.entities || []).filter((e) => (e.fields || []).length);
  const namesOnly = (data.entities || []).filter((e) => !(e.fields || []).length);

  const neighbours = (data.evidence?.neighbours || [])
    .map((n) => `<span class="tag">${esc(n.product)} · ${(n.score * 100).toFixed(0)}%${n.provenance === 'archetype' ? ' (pattern)' : ''}</span>`)
    .join('') || '<span class="goal">No comparable product found.</span>';

  $('blueprintList').innerHTML = [
    block('Compared against', `<div class="tags">${neighbours}</div>`,
      'Every recommendation below is aggregated from these.'),

    block(`Database entities (${entities.length} with fields)`,
      list(entities, (e) => row(
        e.id,
        `${e.fields.length} fields: ${e.fields.slice(0, 6).map((f) => f.name).join(', ')}${e.fields.length > 6 ? '…' : ''}`,
        e.confidence ?? 1,
        e.origin === 'template' ? 'from template' : why(e)
      )) + (namesOnly.length
        ? `<p class="goal">Known but no field data yet: ${esc(namesOnly.map((e) => e.id).join(', '))}</p>`
        : '')),

    block(`APIs (${(bp.apis || []).length})`,
      list(bp.apis, (a) => row(a.key, a.payload?.auth ? `auth: ${a.payload.auth}` : '', a.confidence, why(a)))),

    block(`Authentication (${(bp.auth || []).length})`,
      list(bp.auth, (a) => row(a.key, a.payload?.orgModel ? `${a.payload.orgModel}${a.payload.mfa ? ' · MFA' : ''}` : '', a.confidence, why(a)))),

    block(`Payments (${(bp.payments || []).length})`,
      list(bp.payments, (p) => row(p.key, (p.payload?.suggestedProviders || []).join(', '), p.confidence, why(p)))),

    block(`Notifications (${(bp.notifications || []).length})`,
      list(bp.notifications, (n) => row(n.key, `${n.payload?.channel || ''}${n.payload?.trigger ? ` · ${n.payload.trigger}` : ''}`, n.confidence, why(n)))),

    block(`Analytics events (${(bp.analytics || []).length})`,
      list(bp.analytics, (a) => row(a.key, `${a.payload?.stage || ''}${a.payload?.isNorthStar ? ' · north star' : ''}`, a.confidence, why(a)))),

    block(`Admin panels (${(bp.adminPanels || []).length})`,
      list(bp.adminPanels, (a) => row(a.key, (a.payload?.capabilities || []).join(', '), a.confidence, why(a)))),

    data.evidence?.suggestedNotAdded?.length
      ? block('Suggested, not added',
        list(data.evidence.suggestedNotAdded, (r) => row(r.key, r.label || '', r.confidence, why(r))),
        'Below the confidence bar for becoming a screen. Shown so you can judge for yourself.')
      : ''
  ].join('');
}

// --------------------------------------------------------------- themes

/**
 * The theme gallery.
 *
 * All 1,000 swatch records arrive in one response and are filtered in memory.
 * A request per keystroke would be the obvious design and the wrong one: the
 * whole index is ~200KB, filtering it is sub-millisecond, and the alternative
 * makes the fastest interaction in the app depend on the network.
 */
let themeIndex = [];
let themeFacets = null;
const tokenCache = new Map(); // id -> full token record, populated on demand

fetch(at('/api/themes'))
  .then((r) => r.json())
  .then((data) => {
    themeIndex = data.themes;
    themeFacets = data.facets;

    const option = (value, label) => `<option value="${esc(value)}">${esc(label)}</option>`;
    $('themeIndustry').innerHTML =
      option('', `All ${data.counts.csvIndustries} industries`) +
      data.facets.industries.map((i) => option(i, i)).join('');
    $('themeStyle').innerHTML =
      option('', 'Any style') + data.facets.designStyles.map((s) => option(s, s)).join('');

    drawThemeGrid();
  })
  .catch(() => {
    $('themeGrid').innerHTML = '<p class="goal">The theme pack could not be loaded.</p>';
  });

['themeSearch', 'themeIndustry', 'themeStyle', 'themeMode'].forEach((id) => {
  $(id).addEventListener('input', drawThemeGrid);
});

function filteredThemes() {
  const q = $('themeSearch').value.trim().toLowerCase();
  const industry = $('themeIndustry').value;
  const style = $('themeStyle').value;
  const mode = $('themeMode').value;

  return themeIndex.filter((t) => {
    if (industry && t.industry !== industry) return false;
    if (style && t.style !== style) return false;
    if (mode && t.mode !== mode) return false;
    if (!q) return true;
    return `${t.label} ${t.industry} ${t.style} ${t.font} ${t.layout}`.toLowerCase().includes(q);
  });
}

function drawThemeGrid() {
  if (!themeIndex.length) return;

  const matches = filteredThemes();
  const activeId = current?.theme?.id;

  // The list is capped for rendering, not for searching. 1,000 cards is 1,000
  // DOM nodes for a decision made in the first twenty — the count line says
  // plainly how many were left out so nobody thinks the filter is broken.
  const CAP = 120;
  const shown = matches.slice(0, CAP);

  $('themeCount').textContent = matches.length > CAP
    ? `${matches.length} themes match — showing the first ${CAP}. Narrow the filters to see the rest.`
    : `${matches.length} theme${matches.length === 1 ? '' : 's'} match.`;

  $('themeGrid').innerHTML = shown
    .map((t) => `
      <button class="theme-card${t.id === activeId ? ' on' : ''}" data-theme="${esc(t.id)}" title="${esc(t.label)}">
        <span class="theme-swatch">
          ${t.swatch.map((c) => `<i style="background:${esc(c)}"></i>`).join('')}
        </span>
        <strong>${esc(t.label.split(' — ')[0])}</strong>
        <small>${esc(t.industry)}</small>
        <span class="theme-tags">
          <span class="tag">${esc(t.style)}</span>
          <span class="tag">${esc(t.mode)}</span>
          <span class="tag" title="Secondary text contrast against the background">${t.aa}:1</span>
        </span>
      </button>`)
    .join('') || '<p class="goal">Nothing matches those filters.</p>';
}

$('themeGrid').addEventListener('click', (e) => {
  const card = e.target.closest('[data-theme]');
  if (card) applyTheme(card.dataset.theme);
});

/**
 * Switch theme.
 *
 * Two things have to happen and they have very different costs. Restyling the
 * preview is a handful of CSS custom properties — instant, and done first so
 * the click feels like a light switch. Re-deriving the *spec* (so the downloads
 * carry the new theme) needs the server, and happens quietly afterwards.
 *
 * The iframe is only reloaded when the new theme changes the markup rather than
 * just its appearance, which in practice means a different hero treatment. Every
 * other difference is CSS, and reloading for CSS would trade an instant swap for
 * a visible flash.
 */
async function applyTheme(id) {
  const theme = await loadTheme(id);
  if (!theme) return;

  const structural = current?.theme?.traits?.heroMedia !== theme.traits?.heroMedia;
  paintPreview(theme);

  document.querySelectorAll('[data-theme]').forEach((el) => el.classList.toggle('on', el.dataset.theme === id));

  // Re-run the pipeline so the spec, the proof and both downloads describe the
  // theme now on screen. Skipping this would leave the zip carrying the old one.
  suppressPreviewReload = !structural;
  await generate({ themeId: id, live: true });
}

async function loadTheme(id) {
  if (tokenCache.has(id)) return tokenCache.get(id);
  try {
    const res = await fetch(at(`/api/themes/${encodeURIComponent(id)}`));
    if (!res.ok) return null;
    const theme = await res.json();
    tokenCache.set(id, theme);
    return theme;
  } catch {
    return null;
  }
}

/** Write a theme's variables and traits straight into the live preview. */
function paintPreview(theme) {
  const doc = $('preview').contentDocument;
  if (!doc) return;

  const traits = theme.traits || {};
  doc.querySelectorAll('.pg-frame').forEach((frame) => {
    for (const [key, value] of Object.entries(theme.cssVariables || {})) frame.style.setProperty(key, value);
    frame.dataset.mode = theme.mode;
    if (traits.hero) frame.dataset.hero = traits.hero;
    if (traits.card) frame.dataset.card = traits.card;
    if (traits.cta) frame.dataset.cta = traits.cta;
    if (traits.density) frame.dataset.density = traits.density;
    if (traits.layout) frame.dataset.layout = traits.layout;
    if (traits.shell) frame.dataset.shell = traits.shell;
  });

  // Webfonts are per-document, so the link has to be swapped too or the new
  // theme renders in the old theme's typeface.
  if (theme.fonts) {
    let link = doc.getElementById('pg-theme-font');
    if (!link) {
      link = doc.createElement('link');
      link.id = 'pg-theme-font';
      link.rel = 'stylesheet';
      doc.head.appendChild(link);
    }
    if (link.href !== theme.fonts) link.href = theme.fonts;
  }
}

/** The "current theme" card above the gallery: what was picked, and why. */
/* ── the screen list beside the preview ──────────────────────────────────
   The generated prototype has an explorer of its own inside the frame. Two
   screen lists on one screen is the same duplicate-navigation problem the
   product shell has everywhere else, so this one drives and that one is
   hidden. Both documents are served from this origin, so reaching into the
   frame is a same-origin call rather than a postMessage protocol. */

let activeScreen = null;
let allScreens = [];
let screenFilter = '';

/**
 * The list, grouped and filterable.
 *
 * Two changes from the flat list this replaces, both earned by the same fact:
 * a generated prototype routinely has seventeen screens and sometimes thirty.
 *
 *   GROUPED. Every screen already knows whether it is reachable before signing
 *   in — `public` comes straight off the spec — and that is the split a person
 *   reading a prototype actually thinks in: the pages a stranger sees, and the
 *   product behind the door. A flat alphabet of seventeen names buries the two
 *   or three that matter among the settings pages.
 *
 *   FILTERABLE. Past about a dozen entries, scanning stops working and the
 *   list becomes something you scroll rather than read. Matching on the route
 *   as well as the title matters more than it sounds: "/app" finds the signed-
 *   in surface even when nobody remembers it is called Dashboard.
 */
function renderScreenNav(data) {
  allScreens = data.screens ?? [];
  activeScreen = allScreens[0] ? allScreens[0].id : null;
  screenFilter = '';
  const box = $('screenSearch');
  if (box) box.value = '';
  drawScreenList();
}

function drawScreenList() {
  const list = $('screenList');
  if (!list) return;

  const q = screenFilter.trim().toLowerCase();
  const match = (s) => !q
    || s.title.toLowerCase().includes(q)
    || String(s.route ?? '').toLowerCase().includes(q);
  const shown = allScreens.filter(match);

  /* Public first: it is the order somebody meets the product in. A group with
     nothing in it is not drawn at all rather than drawn empty — an empty
     heading during a filter reads as a bug in the filter. */
  const groups = [
    ['Public', shown.filter((s) => s.public)],
    ['Signed in', shown.filter((s) => !s.public)],
  ].filter(([, rows]) => rows.length);

  list.innerHTML = groups.map(([name, rows]) => `
    <div class="sn-grp">
      <div class="sn-grp-h">${esc(name)}<span>${rows.length}</span></div>
      ${rows.map((s) => `
        <button type="button" data-screen="${esc(s.id)}"
                class="${s.id === activeScreen ? 'on' : ''}"
                title="${esc(s.goal || s.title)}">
          <span class="sn-t">${esc(s.title)}${s.origin === 'intelligence'
            ? ' <span class="sn-intel" title="Inferred from your idea, not the template">•</span>' : ''}</span>
          <span class="sn-route">${esc(s.route)}</span>
        </button>`).join('')}
    </div>`).join('');

  const count = $('snCount');
  if (count) {
    count.textContent = q
      ? `${shown.length} of ${allScreens.length}`
      : `${allScreens.length} screen${allScreens.length === 1 ? '' : 's'}`;
  }
  const none = $('snNone');
  if (none) none.hidden = shown.length > 0;

  list.querySelectorAll('[data-screen]').forEach((btn) => {
    btn.addEventListener('click', () => selectScreen(btn.dataset.screen));
  });
}

/** Make a screen the current one, everywhere that word appears. */
function selectScreen(id, { scroll = false } = {}) {
  if (!id) return;
  activeScreen = id;
  const list = $('screenList');
  list?.querySelectorAll('[data-screen]').forEach((b) =>
    b.classList.toggle('on', b.dataset.screen === id));
  if (scroll) {
    list?.querySelector(`[data-screen="${CSS.escape(id)}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }
  showScreen(id);
  updateHud();
}

/** Step through the screens in list order — the arrow keys, and the HUD. */
function stepScreen(delta) {
  if (!allScreens.length) return;
  const i = allScreens.findIndex((s) => s.id === activeScreen);
  const next = allScreens[Math.min(allScreens.length - 1, Math.max(0, (i < 0 ? 0 : i) + delta))];
  if (next && next.id !== activeScreen) selectScreen(next.id, { scroll: true });
}

$('screenSearch')?.addEventListener('input', (e) => {
  screenFilter = e.target.value;
  drawScreenList();
});

/* Enter opens the first match, so filtering and choosing is one gesture rather
   than type-then-reach-for-the-mouse. Escape clears rather than closing
   anything, which is what a search box in a sidebar should do. */
$('screenSearch')?.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    const first = $('screenList')?.querySelector('[data-screen]');
    if (first) { e.preventDefault(); selectScreen(first.dataset.screen); }
  } else if (e.key === 'Escape' && screenFilter) {
    e.preventDefault();
    e.target.value = '';
    screenFilter = '';
    drawScreenList();
  } else if (e.key === 'ArrowDown') {
    e.preventDefault();
    $('screenList')?.querySelector('[data-screen]')?.focus();
  }
});

/* Up and down move through the list from the list itself. */
$('screenList')?.addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
  const items = [...$('screenList').querySelectorAll('[data-screen]')];
  const i = items.indexOf(document.activeElement);
  if (i < 0) return;
  e.preventDefault();
  const next = items[i + (e.key === 'ArrowDown' ? 1 : -1)];
  if (next) next.focus();
  else if (e.key === 'ArrowUp') $('screenSearch')?.focus();
});

/** Click the matching link inside the preview, so the prototype's own switcher
 *  stays the one thing that decides what a screen looks like. */
function showScreen(id) {
  const doc = previewDoc();
  if (!doc) return;
  const link = doc.querySelector(`[data-screen="${CSS.escape(id)}"]`);
  if (link) link.click();
}

function previewDoc() {
  try {
    return $('preview').contentDocument || null;
  } catch {
    return null;   // different origin — nothing to do, and nothing broken
  }
}

/** Hide the prototype's own explorer while it is framed here, and give the
 *  space back to the screen itself. Injected rather than generated, so the
 *  renderer keeps emitting a document that stands on its own. */
function hideInnerExplorer() {
  const doc = previewDoc();
  if (!doc || !doc.head || doc.getElementById('vwp-embed')) return;
  const style = doc.createElement('style');
  style.id = 'vwp-embed';
  style.textContent = `
    .pg-explorer { display: none !important; }
    .pg-shell { grid-template-columns: minmax(0,1fr) !important; display: block !important; }
    .pg-stage { padding-left: 0 !important; }`;
  doc.head.appendChild(style);
  if (activeScreen) showScreen(activeScreen);
}


function renderThemePanel(data) {
  const theme = data.theme;
  const selection = theme.selection || {};
  const p = theme.provenance || {};
  const c = theme.contrast || {};

  const reasons = (selection.reasons || []).length
    ? `<ul class="theme-why">${selection.reasons.map((r) => `<li>${esc(r.why)}</li>`).join('')}</ul>`
    : '<p class="goal">Picked by hand from the gallery.</p>';

  $('themeCurrent').innerHTML = `
    <div class="theme-current-head">
      <span class="theme-swatch">${['bg', 'surfaceAlt', 'accent', 'text']
        .map((k) => `<i style="background:${esc(theme.cssVariables[`--pg-color-${k === 'surfaceAlt' ? 'surface-alt' : k}`])}"></i>`)
        .join('')}</span>
      <div>
        <strong>${esc(theme.label)}</strong>
        <small>${esc([p.designStyle, p.typography, p.layout && `${p.layout} layout`].filter(Boolean).join(' · '))}</small>
      </div>
    </div>
    ${reasons}
    <p class="theme-contrast">
      Body text <b>${c.textOnBg ?? '—'}:1</b> ·
      secondary <b>${c.mutedOnBg ?? '—'}:1</b> ·
      accent <b>${c.accentOnBg ?? '—'}:1</b>
      <small>WCAG AA needs 4.5:1 for text, 3:1 for interface colour.</small>
    </p>`;

  drawThemeGrid();
}

// ------------------------------------------------------------- tabbing

$('tabs').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-tab]');
  if (!btn) return;
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b === btn));
  document.querySelectorAll('.tabpane').forEach((p) => p.classList.toggle('on', p.dataset.pane === btn.dataset.tab));
});

/* The frame reloads on every regenerate, and each load brings the explorer
   back with it. */
$('preview').addEventListener('load', hideInnerExplorer);

/* ── collapsing the screen list ─────────────────────────────────────────
   Remembered in localStorage: how wide you like a sidebar is a preference,
   not part of a session, and one that resets on every visit is one nobody
   bothers using twice. */
const SCREEN_NAV_KEY = 'vwp.proto.navCollapsed';

function setScreenNavCollapsed(on) {
  const wrap = document.querySelector('.preview-wrap');
  const btn = $('screenNavCollapse');
  if (!wrap) return;
  wrap.classList.toggle('nav-collapsed', on);
  if (btn) {
    btn.setAttribute('aria-expanded', String(!on));
    btn.title = on ? 'Show screens (Ctrl+B)' : 'Collapse sidebar (Ctrl+B)';
    btn.setAttribute('aria-label', btn.title);
  }
  try { localStorage.setItem(SCREEN_NAV_KEY, on ? '1' : '0'); } catch { /* private mode */ }
  /* The stage is about to get 232px wider or narrower. Nothing is scheduled
     here — the ResizeObserver on the stage sees the grid transition frame by
     frame and re-fits as it goes, which is smoother than one jump at the end
     and does not need a number guessing at the transition's duration. */
}

try { if (localStorage.getItem(SCREEN_NAV_KEY) === '1') setScreenNavCollapsed(true); } catch { /* ignore */ }

$('screenNavCollapse')?.addEventListener('click', () =>
  setScreenNavCollapsed(!document.querySelector('.preview-wrap')?.classList.contains('nav-collapsed')));

window.addEventListener('keydown', (e) => {
  if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'b' || e.altKey || e.shiftKey) return;
  if (isTyping(e.target)) return;
  e.preventDefault();
  setScreenNavCollapsed(!document.querySelector('.preview-wrap')?.classList.contains('nav-collapsed'));
});

/* ── the frame as a device ──────────────────────────────────────────────────
   A prototype shown at whatever width the panel happens to be is a prototype
   nobody has checked. These three widths are the ones a product is actually
   judged at, and they are real device viewports rather than round numbers:

     desktop  1440   the width most laptops report, and the width a marketing
                     page is designed against. Height fills the panel, because
                     a desktop page is as tall as its content.
     tablet    834   iPad Pro 11" in portrait — the narrowest width at which a
                     two-column layout is still expected to hold.
     mobile    390   iPhone 14/15. Where a layout breaks if it is going to.

   The frame renders AT that width and is then scaled to fit, rather than being
   squeezed into the panel. Those are different things: a squeezed frame
   re-lays-out at the panel's width and tells you nothing about 390px.
   ───────────────────────────────────────────────────────────────────────── */

const DEVICES = {
  desktop: { w: 1440, h: null, label: 'Desktop' },
  tablet: { w: 834, h: 1112, label: 'Tablet' },
  mobile: { w: 390, h: 844, label: 'Mobile' },
};

const ZOOM_STEPS = [0.25, 0.33, 0.5, 0.67, 0.75, 0.9, 1, 1.25, 1.5, 2];
const DEVICE_KEY = 'vwp.proto.device';

let device = 'desktop';
let zoom = 1;
let zoomMode = 'fit';        // 'fit' recomputes on resize; 'manual' stays put

try {
  const saved = localStorage.getItem(DEVICE_KEY);
  if (DEVICES[saved]) device = saved;
} catch { /* private mode — desktop is a fine default */ }

/**
 * Put the device on the stage at the right size.
 *
 * The scale lives on `.device` and the LAYOUT BOX lives on `.device-fit`
 * around it, sized to the post-scale dimensions. A transform does not affect
 * layout, so scaling alone would leave a frame that reserves its full unscaled
 * height — a mobile preview at 50% would sit in the top half of an 844px hole
 * and the stage would scroll for no reason.
 */
function layoutPreview() {
  const stage = $('stage');
  const fit = $('deviceFit');
  const dev = $('device');
  if (!stage || !fit || !dev) return;

  const d = DEVICES[device];
  /* Breathing room, and room for the bezel's shadow — except a desktop screen
     being presented, which should reach the edges. A dotted margin around a
     full-screen prototype is this tool announcing itself in the middle of
     somebody's demo. The framed devices keep their gutter either way: a phone
     pressed against the edge of the display looks like a mistake. */
  const GUTTER = presenting && device === 'desktop' ? 0 : 28;

  /* A stage with no size is a stage that has not been shown yet — the whole
     result panel is `hidden` until the first prototype arrives. Measuring it
     then and dividing produced a fit zoom of 8%, and because Fit only
     recomputes on a resize, that 8% was what a founder saw until they happened
     to touch a control. Bail out instead and let the observer below call back
     the moment the panel has a width. */
  if (stage.clientWidth < 2 || stage.clientHeight < 2) return;

  const availW = Math.max(120, stage.clientWidth - GUTTER * 2);
  const availH = Math.max(120, stage.clientHeight - GUTTER * 2);

  if (zoomMode === 'fit') {
    /* Never scale a device UP to fill the panel. A 390px screen blown up to
       180% is not what a phone looks like; it is a phone with everything
       wrong. Fit means "make it fit", not "make it big". */
    zoom = Math.min(1, availW / d.w, d.h ? availH / d.h : Infinity);
  }

  /* A desktop page has no natural height, so it gets the panel's — measured in
     pre-scale pixels, which is what the iframe's own layout will use. */
  const h = d.h ?? Math.max(400, Math.round(availH / zoom));

  dev.style.width = `${d.w}px`;
  dev.style.height = `${h}px`;
  dev.style.transform = zoom === 1 ? 'none' : `scale(${zoom})`;
  fit.style.width = `${Math.round(d.w * zoom)}px`;
  fit.style.height = `${Math.round(h * zoom)}px`;

  const wrap = $('previewWrap');
  wrap?.classList.toggle('framed', device !== 'desktop');

  const pct = Math.round(zoom * 100);
  const lvl = $('zoomLevel');
  if (lvl) lvl.textContent = `${pct}%`;
  const dims = $('previewDims');
  if (dims) dims.textContent = `${d.w} × ${d.h ?? 'fill'}`;

  $('zoomFit')?.classList.toggle('on', zoomMode === 'fit');
  $('zoomIn') && ($('zoomIn').disabled = zoom >= ZOOM_STEPS[ZOOM_STEPS.length - 1]);
  $('zoomOut') && ($('zoomOut').disabled = zoom <= ZOOM_STEPS[0]);
}

function setDevice(next, focus = false) {
  if (!DEVICES[next]) return;
  device = next;
  try { localStorage.setItem(DEVICE_KEY, next); } catch { /* ignore */ }
  /* Changing width goes back to Fit. Keeping a manual 100% while switching
     from desktop to mobile leaves a 390px frame marooned in the middle of a
     wide panel, which reads as broken rather than as zoomed. */
  zoomMode = 'fit';
  $('deviceSeg')?.querySelectorAll('[data-device]').forEach((b) => {
    const on = b.dataset.device === next;
    b.classList.toggle('on', on);
    b.setAttribute('aria-checked', String(on));
    b.tabIndex = on ? 0 : -1;
    if (on && focus) b.focus();
  });
  layoutPreview();
}

function setZoom(z) {
  zoomMode = 'manual';
  zoom = Math.min(ZOOM_STEPS[ZOOM_STEPS.length - 1], Math.max(ZOOM_STEPS[0], z));
  layoutPreview();
}

/** The next step up or down from wherever the zoom currently sits. */
function stepZoom(dir) {
  const i = ZOOM_STEPS.findIndex((s) => (dir > 0 ? s > zoom + 0.001 : s >= zoom - 0.001));
  if (dir > 0) setZoom(ZOOM_STEPS[i === -1 ? ZOOM_STEPS.length - 1 : i]);
  else setZoom(ZOOM_STEPS[Math.max(0, (i === -1 ? ZOOM_STEPS.length : i) - 1)]);
}

$('deviceSeg')?.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-device]');
  if (btn) setDevice(btn.dataset.device);
});

/* Arrow keys inside the group, as a radiogroup should. */
$('deviceSeg')?.addEventListener('keydown', (e) => {
  const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
  if (!step) return;
  e.preventDefault();
  const names = Object.keys(DEVICES);
  const i = names.indexOf(device);
  setDevice(names[(i + step + names.length) % names.length], true);
});

$('zoomIn')?.addEventListener('click', () => stepZoom(1));
$('zoomOut')?.addEventListener('click', () => stepZoom(-1));
$('zoomLevel')?.addEventListener('click', () => setZoom(1));
$('zoomFit')?.addEventListener('click', () => { zoomMode = 'fit'; layoutPreview(); });

/**
 * Fit is a promise about the stage's current size, so it has to be re-kept
 * every time that size changes.
 *
 * A ResizeObserver rather than a window resize listener, because most of the
 * changes are not window resizes: the panel appearing when the first prototype
 * arrives, the sidebar collapsing, the tab becoming visible, presentation mode
 * going full screen. Each of those was previously either missed or chased with
 * a `setTimeout` guessing at when the transition would finish. The observer
 * fires when the box actually changed, which is the only moment the number is
 * right.
 *
 * Coalesced onto a frame: a CSS transition emits a callback per frame, and
 * re-laying out inside the observer's own callback is how you earn a
 * ResizeObserver loop warning.
 */
let layoutQueued = false;
function queueLayout() {
  if (layoutQueued) return;
  layoutQueued = true;
  requestAnimationFrame(() => { layoutQueued = false; layoutPreview(); });
}

if (typeof ResizeObserver === 'function' && $('stage')) {
  new ResizeObserver(queueLayout).observe($('stage'));
} else {
  /* No observer: the window is the only signal there is. */
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(layoutPreview, 80);
  });
}

/* ── presenting ─────────────────────────────────────────────────────────────
   Somebody showing this to a room, or to themselves without the machinery
   around it. Two mechanisms, and the CSS one is the one that always works:
   this app is normally framed inside the product shell, where the Fullscreen
   API needs an `allow` attribute on a frame we do not control. The fixed-
   position mode fills whatever box we are in, which inside the shell is the
   whole content area, and native fullscreen is requested on top of it as a
   best effort that is allowed to fail silently.
   ───────────────────────────────────────────────────────────────────────── */

let presenting = false;

function setPresenting(on) {
  const wrap = $('previewWrap');
  if (!wrap || presenting === on) return;
  presenting = on;
  wrap.classList.toggle('presenting', on);
  document.body.classList.toggle('presenting', on);
  const hud = $('presentHud');
  if (hud) hud.hidden = !on;
  const btn = $('presentBtn');
  if (btn) {
    btn.textContent = on ? 'Leave' : 'Present';
    btn.title = on ? 'Leave full screen (Esc)' : 'Present full screen (F · Esc to leave)';
  }

  if (on) {
    wrap.requestFullscreen?.().catch(() => { /* framed — the CSS mode stands alone */ });
  } else if (document.fullscreenElement) {
    document.exitFullscreen?.().catch(() => {});
  }

  updateHud();
  /* After the layout has actually changed, not before it. */
  requestAnimationFrame(layoutPreview);
}

function updateHud() {
  const label = $('hudLabel');
  if (!label) return;
  const i = allScreens.findIndex((s) => s.id === activeScreen);
  const s = allScreens[i];
  label.textContent = s ? `${s.title} · ${i + 1}/${allScreens.length}` : '';
  const prev = $('hudPrev');
  const next = $('hudNext');
  if (prev) prev.disabled = i <= 0;
  if (next) next.disabled = i < 0 || i >= allScreens.length - 1;
}

$('presentBtn')?.addEventListener('click', () => setPresenting(!presenting));
$('hudExit')?.addEventListener('click', () => setPresenting(false));
$('hudPrev')?.addEventListener('click', () => stepScreen(-1));
$('hudNext')?.addEventListener('click', () => stepScreen(1));

/* Leaving fullscreen by pressing Escape does not go through our button, so the
   class has to be taken off when the browser says so rather than when we do. */
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement && presenting) setPresenting(false);
});

const isTyping = (t) => !!t
  && (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT' || t.isContentEditable);

window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;

  if (e.key === 'Escape' && presenting) { e.preventDefault(); return setPresenting(false); }
  if (e.key === 'f' || e.key === 'F') { e.preventDefault(); return setPresenting(!presenting); }

  /* Paging through screens only while presenting: outside it the arrow keys
     belong to the sidebar and to the page's own scrolling. */
  if (presenting && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
    e.preventDefault();
    return stepScreen(e.key === 'ArrowRight' ? 1 : -1);
  }
  if (e.key === '/' && !presenting) { e.preventDefault(); $('screenSearch')?.focus(); }
});

/* The first layout, once the panel has a size to measure. */
requestAnimationFrame(() => { setDevice(device); });
