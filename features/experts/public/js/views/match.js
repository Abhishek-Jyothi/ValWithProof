/* Find a mentor — brief form, Python-inferred signals, ranked shortlist. */

import { el, mount } from '../dom.js';
import { api } from '../api.js';
import { state, set } from '../store.js';
import { portrait } from '../portrait.js';
import { stars, tierPill, verifiedBadge, empty, errorBar, spinner } from '../format.js';
import { toast } from '../ui.js';
import { navigate, onLeave } from '../router.js';
import { founderProfile, matchTaxonomy } from '../founder.js';
import { catalogCard, catalogGrid } from '../catalog.js';

/* The idea is collected once, on the ValWithProof home page, and arrives as
   ?idea=. This view no longer asks for it — the dropdowns and topic chips stay,
   because those refine the brief rather than restate the idea. */
const params = new URLSearchParams(window.location.search);
const SHARED_IDEA = (params.get('idea') || '').trim();
const SHELL_HOME = params.get('home') || '/';

const isAvailableNow = (m) => (m.availableUntil ?? 0) > Date.now();
const minutesLeft = (m) => Math.max(1, Math.ceil(((m.availableUntil ?? 0) - Date.now()) / 60000));

/* ── one vocabulary, two screens ───────────────────────────────────────────
   The founder's "Business areas" and the mentor's "Advisory scope · Areas you
   advise on" are rendered from the same taxonomy, and the ranking is largely
   the overlap between them. `normTopic` is the browser's copy of the fold the
   Python scorer applies in pipeline/score.py::_norm — casefold, "&" spelled
   out, everything else collapsed to single spaces.

   It exists so the count printed on a chip is counted the same way the score
   is. A chip that says "3 mentors" while the ranking finds none is worse than
   no chip at all: it is the interface disagreeing with itself, in the one
   place a founder has no way to check. Keep the two in step — if one changes,
   change the other. */
const normTopic = (s) => String(s ?? '')
  .toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();

/* How many listed mentors advise on this area. Counted off the mentors already
   in the store, so this costs nothing and needs no round trip. */
function advisorCount(topic) {
  const key = normTopic(topic);
  if (!key) return 0;
  return (state.mentors ?? []).reduce(
    (n, m) => n + ((m.expertise ?? []).some(e => normTopic(e) === key) ? 1 : 0), 0);
}

export function matchView(root) {
  const cfg = state.config;
  const form = state.brief ?? {
    idea: SHARED_IDEA, domain: '', stage: '', geo: '',
    challenges: [], lang: '', win: state.account?.workingHours ?? [9, 22]
  };
  /* A saved brief from an earlier visit must not outrank a newer idea. */
  if (SHARED_IDEA) form.idea = SHARED_IDEA;
  let busy = false;

  /* ── the founder's own profile ────────────────────────────────────────
     They answered these questions once, in the shell, and the point of
     answering them once is that nothing asks again. Fetched rather than
     required: standalone there is no gateway and no account, and this view
     has to keep working without one.

     Only fills in what is still blank. A founder who set the domain here
     to something other than what is on their profile meant it. */
  let prefilled = [];
  founderProfile().then(p => {
    if (!p) return;
    const brief = matchTaxonomy(p, cfg.taxonomy);
    const filled = [];
    for (const key of ['domain', 'stage', 'geo', 'lang']) {
      if (!form[key] && brief[key]) { form[key] = brief[key]; filled.push(key); }
    }
    if (!form.challenges.length && brief.challenges.length) {
      form.challenges = brief.challenges.slice(0, cfg.rules.maxChallenges);
      filled.push('topics');
    }
    if (!form.idea && brief.idea) { form.idea = brief.idea; filled.push('idea'); }
    if (!filled.length) return;
    prefilled = filled;
    render();
  }).catch(() => { /* no gateway, no profile — the form is simply empty */ });

  /* The live rail lives in its own node so the countdown can be repainted
     without rebuilding the page under it. Re-rendering everything on a timer
     is how a half-filled form loses focus mid-keystroke, and this view is
     mostly form. */
  const railHost = el('div');

  render();

  /* Match on arrival, once, if there is an idea and nothing ranked yet. */
  if (SHARED_IDEA && !state.matchResult && !busy) run();

  /* "At their desk" expires on its own, so the rail has to notice — and the
     mentors are re-read, because somebody switching themselves on is the
     other half of the same fact. Stopped by the router on the way out; see
     the note at the head of router.js. */
  let gone = false;
  /* Repainted only when the rail would look different — who is at their desk
     and until when. Redrawing an identical rail every tick is churn the
     founder sees and gains nothing from. */
  const railKey = () => JSON.stringify((state.mentors ?? [])
    .map((m) => [m.id, m.name, m.photo, m.availableUntil, (m.availableUntil ?? 0) > Date.now()]));
  let railShown = railKey();
  const tick = setInterval(async () => {
    if (gone || document.hidden) return;
    try {
      const fresh = await api.mentors();
      if (Array.isArray(fresh)) state.mentors = fresh;
    } catch { /* the next tick tries again */ }
    if (gone) return;
    const k = railKey();
    if (k !== railShown) { railShown = k; paintRail(); }
  }, 20000);
  onLeave(() => { gone = true; clearInterval(tick); });

  function render() {
    mount(root,
      hero(),
      railHost,
      state.error ? errorBar(state.error, () => { set({ error: null }); render(); }) : null,
      briefCard(),
      state.matchResult ? resultsSection() : null);
    paintRail();
  }

  function paintRail() { mount(railHost, nowRail()); }

  /* ── the top of the page ──────────────────────────────────────────────
     Who is here, said before anything is asked of anybody. Reports opens
     with a hero and Experts opened with a form label, which is backwards:
     this is the only part of the product with a person on the other end of
     it and the only part that costs anything. */
  function hero() {
    const all = state.mentors ?? [];
    const live = all.filter(isAvailableNow).length;
    const paid = all.filter(m => m.priceMode === 'paid').length;
    const meetings = all.reduce((n, m) => n + (m.sessions ?? 0), 0);
    const rated = all.filter(m => m.rating);
    const avg = rated.length
      ? (rated.reduce((n, m) => n + m.rating, 0) / rated.length).toFixed(1)
      : null;

    /* Compact since the page gained the Matched / Browse switch above it.
       The hero used to carry two buttons — "Build my shortlist", which is
       the brief's own submit button printed a second time, and "Browse all
       mentors", which is the switch printed a second time — and a stat row
       that said "0 meetings held" to every founder on a young marketplace.
       A zero is only shown where it is useful; social proof that proves the
       opposite is left out until it is true. */
    const stat = (value, label, cls = '') =>
      el('div.xstat' + cls, el('b', value), el('span', label));
    return el('div.xhero.compact', el('div.xhero-in',
      el('div.xhero-copy',
        el('span.eyebrow', '◆ Verified operators'),
        el('h1', 'Ask someone who has already done it.'),
        el('p',
          'Every mentor is identity-, LinkedIn- and company-checked before listing. ',
          'You see their price before you commit.')),
      el('div.xstats',
        stat(all.length, 'Verified mentors'),
        live ? stat(live, 'At their desk', '.live') : null,
        meetings ? stat(meetings.toLocaleString('en-IN'), 'Meetings held') : null,
        avg ? stat(`${avg}★`, 'Avg rating') : null)));
  }

  /* Whoever is free at this second, and for how much longer. The one fact on
     this page that stops being true while you read it, so it goes above the
     form rather than below the ranking. */
  function nowRail() {
    const live = (state.mentors ?? []).filter(isAvailableNow);
    if (!live.length) return null;

    return el('div.nowrail',
      el('div.nowrail-hd',
        el('span.livedot'),
        el('h2', `${live.length} mentor${live.length === 1 ? '' : 's'} at their desk right now`),
        el('span.help', { style: { marginTop: 0 } }, 'No slot to pick — walk in')),
      el('div.nowrail-scroll', live.slice(0, 10).map(m => el('div.nowcard',
        el('div.row', { style: { gap: '9px', alignItems: 'center' } },
          portrait(m, { size: 34, round: true }),
          el('div', { style: { minWidth: 0 } },
            el('div.nm', m.name),
            el('div.rl', m.occupation))),
        el('div.row', { style: { gap: '6px', justifyContent: 'space-between' } },
          el('span.left', `${minutesLeft(m)} min left`),
          el('span.pricetag',
            m.priceMode === 'paid' && m.sessionPriceInr
              ? `₹${Number(m.sessionPriceInr).toLocaleString('en-IN')}`
              : 'Free',
            el('small', `${m.sessionMins ?? 45} min`))),
        el('button.btn.sm', {
          /* Opens the profile with Instant selected — see browse.js. */
          onclick: () => { state.wantInstant = m.id; navigate(`/mentor/${m.id}`); },
        }, 'View & start')))));
  }

  function briefCard() {
    /* target="_top" because this runs inside the product shell's frame. */
    const ideaBlock = el('div.idea-banner',
      el('div.idea-body',
        el('span.idea-label', 'Your idea'),
        el('p.idea-text', form.idea ||
          'No idea yet. Write one on the ValWithProof home page and the shortlist builds itself here.')),
      el('a.idea-change', { href: SHELL_HOME, target: '_top', rel: 'noopener' },
        form.idea ? 'Change idea' : 'Write your idea'));

    /* ── how many mentors actually advise on each area ──────────────────
       The chips below are the founder's half of a pair. The other half is
       "Advisory scope · Areas you advise on" in the mentor portal, ticked
       from this same list, and the ranking is largely the overlap between
       the two — so a founder picking an area nobody has ticked is picking a
       guaranteed zero and finding out only after the shortlist comes back
       thin.

       The count is on the chip now, before the click. It comes from the
       mentors already loaded — no request, nothing to wait for — and
       `advisorCount` is normalised the same way the scorer normalises, so
       what a chip claims and what the ranking counts cannot disagree. */
    /* Areas somebody actually advises on come first, most-covered first;
       the taxonomy order holds within a tie. The count is shown only when
       there is one — fourteen grey zeros were the loudest thing in the card. */
    const picked = el('span.brief-count');
    const paintPicked = () => {
      picked.textContent = `${form.challenges.length} of ${cfg.rules.maxChallenges} picked`;
      picked.classList.toggle('full', form.challenges.length >= cfg.rules.maxChallenges);
    };
    paintPicked();
    const topics = cfg.taxonomy.topics
      .map((t, i) => ({ t, i, n: advisorCount(t) }))
      .sort((a, b) => (b.n > 0) - (a.n > 0) || b.n - a.n || a.i - b.i);
    const chips = topics.map(({ t, n }) => {
      const on = form.challenges.includes(t);
      const chip = el('button.chip.area', {
        type: 'button',
        class: [on ? 'on' : '', n ? '' : 'nomentor'].filter(Boolean).join(' '),
        'aria-pressed': on ? 'true' : 'false',
        title: n
          ? `${n} mentor${n > 1 ? 's' : ''} advise${n > 1 ? '' : 's'} on this`
          : 'No mentor lists this yet — the pipeline falls back to closely related areas',
        onclick: () => {
          const i = form.challenges.indexOf(t);
          if (i >= 0) form.challenges.splice(i, 1);
          else if (form.challenges.length < cfg.rules.maxChallenges) form.challenges.push(t);
          else return toast(`Pick at most ${cfg.rules.maxChallenges}`);
          /* Toggle the node this handler belongs to, not `e.target` — the
             count is a child span. */
          const now = chip.classList.toggle('on');
          chip.setAttribute('aria-pressed', now ? 'true' : 'false');
          paintPicked();
        }
      },
      el('span.chipck', { 'aria-hidden': 'true' }),
      t,
      n ? el('span.chipn', { title: `${n} mentor${n > 1 ? 's' : ''}` }, n) : null);
      return chip;
    });

    const select = (label, key, options, blank) =>
      el('div',
        el('label.f', label),
        el('select.inp', { value: form[key] ?? '', onchange: e => { form[key] = e.target.value; } },
          blank ? el('option', { value: '' }, blank) : null,
          options.map(o => el('option', { value: o, selected: form[key] === o }, o))));

    const hour = (which) => el('select.inp.hour', {
      'aria-label': which === 0 ? 'Available from' : 'Available until',
      onchange: e => { form.win[which] = Number(e.target.value); }
    }, Array.from({ length: 24 }, (_, i) => {
      const v = which === 0 ? i : i + 1;
      return el('option', { value: v, selected: form.win[which] === v }, `${String(v).padStart(2, '0')}:00`);
    }));

    const submit = el('button.btn.p.brief-go', { onclick: run }, state.matchResult ? 'Update matches' : 'Analyse & recommend');

    function syncButton() { submit.disabled = busy || !form.idea.trim(); }
    syncButton();

    /* A form that filled itself in has to say so, and say from where. */
    /* Field names, not field KEYS. The first draft printed "domain, stage,
       geo, lang, topics" straight out of the form object, which is the
       program's vocabulary rather than a person's. */
    const FIELD_WORDS = {
      idea: 'what you are building', domain: 'domain', stage: 'stage',
      geo: 'market', lang: 'language', topics: 'what you are stuck on',
    };
    const listOf = (keys) => {
      const words = keys.map(k => FIELD_WORDS[k] ?? k);
      if (words.length === 1) return words[0];
      return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
    };

    const prefillNote = prefilled.length
      ? el('div.prefill',
          el('span.ic', '✓'),
          el('span', { style: { flex: 1, minWidth: '200px' } },
            el('b', 'Filled in from your founder profile'), ' — ',
            listOf(prefilled),
            '. Change anything here and the change is only for this shortlist.'),
          el('button.edit', {
            onclick: () => {
              /* The profile lives in the shell, one frame up. Standalone
                 there is no shell and the button is not drawn at all. */
              if (window.parent !== window) {
                window.parent.postMessage({ type: 'vwp:open-profile' }, window.location.origin);
              }
            }
          }, 'Edit profile'))
      : null;

    /* Three numbered steps and one action bar, instead of one long card
       with the submit button parked at the end of the working-hours row. */
    const step = (n, title, sub, aside, ...body) => el('section.brief-step',
      el('div.brief-step-hd',
        el('span.brief-n', n),
        el('div.brief-step-t', el('h3', title), sub ? el('p', sub) : null),
        aside),
      ...body);

    return el('div.card.brief', { style: { marginBottom: '18px' } },
      el('div.brief-hd',
        el('h2', 'Your brief'),
        el('p.help', 'Mentors read this before the meeting. Leave anything blank and the pipeline infers it.')),
      prefillNote,
      ideaBlock,
      step(1, 'About your startup', null, null,
        el('div.grid.g4',
          select('Domain', 'domain', cfg.taxonomy.domains, 'Infer from my brief'),
          select('Stage', 'stage', cfg.taxonomy.stages, 'Infer from my brief'),
          select('Primary market', 'geo', cfg.taxonomy.geos, 'Infer from my brief'),
          select('Language', 'lang', cfg.taxonomy.langs, 'No preference'))),
      step(2, 'Where you need help',
        ['Matched against each mentor’s advisory scope. ',
         el('span.chipn.legend', '2'), ' = mentors who advise on it.'],
        picked,
        el('div.brief-chips', chips)),
      el('div.brief-bar',
        el('div.brief-hours',
          el('span.brief-hours-l', 'Available (IST)'),
          hour(0), el('span.brief-to', 'to'), hour(1)),
        submit));
  }

  async function run() {
    if (!form.idea.trim()) return;
    busy = true;
    mount(root, el('h1', 'Find a mentor'), spinner('Analysing your brief…'));
    try {
      const result = await api.match(form, form.win, 4);
      Object.assign(form, result.brief);
      set({ brief: { ...form }, matchResult: result, error: null });
    } catch (err) {
      set({ error: err });
    } finally {
      busy = false;
      render();
    }
  }

  function resultsSection() {
    const { analysis, ranked, brief } = state.matchResult;
    return el('div',
      insightPanel(analysis, brief),
      el('div.row.wrap', { style: { margin: '18px 0 12px' } },
        el('h2', { style: { margin: 0 } }, 'Recommended mentors'),
        el('span.tag.g', brief.domain), el('span.tag', brief.stage), el('span.tag', brief.geo),
        el('div', { style: { flex: 1 } }),
        ranked.length ? el('span.help', { style: { marginTop: 0 } }, 'Click a card for the full profile') : null),
      ranked.length
        ? catalogGrid(ranked.map((r, i) => matchCard(r, i + 1)), { cols: 2 })
        : empty('search', 'No mentors are available yet.',
            el('div.help', { style: { maxWidth: '420px', margin: '0 auto' } },
              'Your brief is saved. Add mentors via POST /api/mentors and the ranked shortlist appears here.')));
  }
}

/* What the pipeline inferred, and how confident it was. */
function insightPanel(analysis, brief) {
  if (!analysis) return null;
  const inferred = Object.entries(analysis.inferred ?? {});
  const q = analysis.briefQuality ?? 0;

  return el('div.insight',
    el('h3', 'Brief analysis'),
    el('div.qmeter',
      el('span', { style: { fontSize: '12px', fontWeight: 700 } }, 'Brief quality'),
      el('span.bar', el('i', { style: { width: `${q}%` } })),
      el('span.v', `${q}/100`)),
    analysis.notes?.length
      ? el('ul.notelist', analysis.notes.map(n => el('li', n)))
      : el('div.help', 'Strong brief — the mentor has what they need to prepare.'),
    inferred.length
      ? el('div', { style: { marginTop: '12px' } },
          inferred.map(([field, info]) => el('div.infrow',
            el('span.k', field === 'challenges' ? 'topics' : field),
            el('b', Array.isArray(info.value) ? info.value.join(', ') : info.value),
            el('span.conf', `${Math.round(info.confidence * 100)}% confident`),
            info.evidence?.length ? el('span.ev', `matched “${info.evidence.join('”, “')}”`) : null)))
      : null,
    analysis.traction && Object.keys(analysis.traction).length
      ? el('div.infrow', { style: { marginTop: '10px' } },
          el('span.k', 'traction'),
          Object.entries(analysis.traction).map(([k, v]) =>
            el('span.tag', `${k.replace(/_/g, ' ')}: ${Array.isArray(v) ? v.join(', ') : v}`)))
      : null);
}

/* A shortlist entry is a catalog card with the ranking's evidence attached:
   the rank, the fit dial, the founder's business areas against this mentor's
   scope, and the score breakdown folded under "Why this match". See
   js/catalog.js for why the card is shared with Browse and the profile. */
function matchCard(r, rank) {
  const m = r.mentor;
  const parts = r.parts ?? [];
  const got = parts.reduce((n, p) => n + (Number(p[1]) || 0), 0);
  const max = parts.reduce((n, p) => n + (Number(p[2]) || 0), 0);
  return catalogCard(m, {
    rank,
    fit: max ? (got / max) * 100 : undefined,
    parts,
    why: r.why,
    extra: coverageRow(r, m),
    onInstant: (x) => { state.wantInstant = x.id; navigate(`/mentor/${x.id}`); },
  });
}

const tbox = (n, l) => el('div.tbox', el('div.n', n), el('div.l', l));

/* ── the founder's areas, against this mentor's advisory scope ─────────────
   "Skill match 21/28" is a number a founder has to take on trust. This is the
   same fact stated as the thing they actually chose: each business area they
   picked, with a tick if this mentor advises on it, a link icon if the mentor
   advises on something next to it, and a cross if nobody here covers it.

   The cross is the point. A shortlist that only shows what a mentor is good at
   is a sales page; the gap is what tells a founder whether to book this person
   or keep looking, and it is knowable before the meeting rather than during
   it.

   `coverage` is computed by the scorer alongside the score itself — see
   pipeline/score.py::_match_needs — so this cannot drift from the ranking. An
   older pipeline that does not send it renders nothing rather than guessing,
   because a guess here would be an authoritative-looking lie about fit. */
function coverageRow(r, m) {
  const c = r.coverage;
  if (!c || !(c.needs ?? []).length) return null;

  const covered = new Set(c.covered ?? []);
  const via = new Map((c.adjacent ?? []).map(([need, area]) => [need, area]));

  return el('div.cover',
    el('div.cover-hd',
      el('span.cover-ttl', 'Your business areas'),
      el('span.cover-n', `${covered.size}/${c.needs.length} directly covered`)),
    el('div.cover-list', c.needs.map((need) => {
      const direct = covered.has(need);
      const near = via.get(need);
      return el('span', {
        class: `cover-item ${direct ? 'yes' : near ? 'near' : 'no'}`,
        title: direct
          ? `${m.name.split(' ')[0]} lists this in their advisory scope`
          : near
            ? `Not listed, but ${m.name.split(' ')[0]} advises on ${near}, which is the same conversation`
            : `${m.name.split(' ')[0]} does not advise on this`,
      },
        el('span.cover-ic', direct ? '✓' : near ? '≈' : '✕'),
        need,
        near ? el('small', ` via ${near}`) : null);
    })));
}
