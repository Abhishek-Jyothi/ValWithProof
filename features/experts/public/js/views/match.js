/* Find a mentor — brief form, Python-inferred signals, ranked shortlist. */

import { el, mount } from '../dom.js';
import { api } from '../api.js';
import { state, set } from '../store.js';
import { portrait } from '../portrait.js';
import { stars, tierPill, verifiedBadge, empty, errorBar, spinner } from '../format.js';
import { toast } from '../ui.js';
import { navigate, onLeave } from '../router.js';
import { founderProfile, matchTaxonomy } from '../founder.js';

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
  const tick = setInterval(async () => {
    if (gone) return;
    try {
      const fresh = await api.mentors();
      if (Array.isArray(fresh)) state.mentors = fresh;
    } catch { /* the next tick tries again */ }
    if (!gone) paintRail();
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

    return el('div.xhero', el('div.xhero-in',
      el('span.eyebrow', '◆ Verified operators'),
      el('h1', 'Ask someone who has already done it.'),
      el('p',
        'Every mentor here has had their identity, their LinkedIn and their company checked ',
        'before they could be listed. They set their own price, you see the whole of it before ',
        'you commit, and one payment covers the meeting and the conversation around it.'),
      el('div.xstats',
        el('div.xstat', el('b', all.length), el('span', 'Verified mentors')),
        /* "Free right now" counted mentors who were AVAILABLE, in a product
           where free also means costs nothing — the same word for two things,
           one slot apart from a stat that meant the other one. It is "At their
           desk" now, which is what Browse has always called it and what the
           number actually is.

           The fallback was "Meet for free". A mentor may still charge nothing;
           a counter pointing founders at the ones who do is a founder
           requesting a free meeting, and this app does not do that any more. */
        live
          ? el('div.xstat.live', el('b', live), el('span', 'At their desk'))
          : el('div.xstat', el('b', paid), el('span', 'Set their own price')),
        el('div.xstat', el('b', meetings.toLocaleString('en-IN')), el('span', 'Meetings held')),
        avg ? el('div.xstat', el('b', `${avg}★`), el('span', 'Average rating')) : null),
      el('div.xhero-act',
        el('button.btn.p', {
          onclick: () => {
            if (form.idea.trim()) return run();
            document.querySelector('.idea-banner')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        }, state.matchResult ? 'Re-run my shortlist' : 'Build my shortlist'),
        el('button.btn', { onclick: () => navigate('/browse') }, 'Browse all mentors'))));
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
    const chips = cfg.taxonomy.topics.map(t => {
      const n = advisorCount(t);
      const chip = el('button.chip', {
        class: [form.challenges.includes(t) ? 'on' : '', n ? '' : 'nomentor']
          .filter(Boolean).join(' '),
        title: n
          ? `${n} mentor${n > 1 ? 's' : ''} advise${n > 1 ? '' : 's'} on this`
          : 'No mentor has listed this in their advisory scope yet — the pipeline '
            + 'will fall back to closely related areas',
        onclick: () => {
          const i = form.challenges.indexOf(t);
          if (i >= 0) form.challenges.splice(i, 1);
          else if (form.challenges.length < cfg.rules.maxChallenges) form.challenges.push(t);
          else return toast(`Pick at most ${cfg.rules.maxChallenges}`);
          /* Toggle the node this handler belongs to, not `e.target` — the
             count is a child span, so clicking the number itself used to
             toggle the class on the span and leave the chip unstyled. */
          chip.classList.toggle('on');
        }
      }, t, el('span.chipn', n || '0'));
      return chip;
    });

    const select = (label, key, options, blank) =>
      el('div',
        el('label.f', label),
        el('select.inp', { value: form[key] ?? '', onchange: e => { form[key] = e.target.value; } },
          blank ? el('option', { value: '' }, blank) : null,
          options.map(o => el('option', { value: o, selected: form[key] === o }, o))));

    const hour = (which) => el('select.inp', {
      style: { width: '90px', padding: '6px 8px' },
      onchange: e => { form.win[which] = Number(e.target.value); }
    }, Array.from({ length: 24 }, (_, i) => {
      const v = which === 0 ? i : i + 1;
      return el('option', { value: v, selected: form.win[which] === v }, `${String(v).padStart(2, '0')}:00`);
    }));

    const submit = el('button.btn.p', { onclick: run }, state.matchResult ? 'Re-run matching' : 'Analyse & recommend');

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

    return el('div.card.pad', { style: { marginBottom: '18px' } },
      el('h2', 'Your brief'),
      el('p.help', { style: { marginBottom: '13px' } },
        'The mentor reads this before the meeting. Leave the dropdowns blank and the pipeline will infer them.'),
      prefillNote,
      ideaBlock,
      el('div.grid.g4', { style: { marginTop: '13px' } },
        select('Domain', 'domain', cfg.taxonomy.domains, 'Infer from my brief'),
        select('Stage', 'stage', cfg.taxonomy.stages, 'Infer from my brief'),
        select('Primary market', 'geo', cfg.taxonomy.geos, 'Infer from my brief'),
        select('Language', 'lang', cfg.taxonomy.langs, 'No preference')),
      el('div', { style: { marginTop: '14px' } },
        el('label.f', `Business areas — pick up to ${cfg.rules.maxChallenges}, or let the pipeline suggest them`),
        el('p.help', { style: { margin: '0 0 8px' } },
          'These are matched against each mentor’s ',
          el('b', 'advisory scope'),
          ' — the same list they tick on their own profile. The number on each '
          + 'area is how many mentors currently advise on it.'),
        el('div.row.wrap', { style: { gap: '7px' } }, chips)),
      el('div.row.wrap', { style: { marginTop: '14px', fontSize: '12.5px' } },
        el('span', { style: { fontWeight: 700, color: 'var(--ink2)' } }, 'My working hours (IST)'),
        hour(0), el('span', { style: { color: 'var(--muted)' } }, 'to'), hour(1),
        el('div', { style: { flex: 1 } }),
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
        ? el('div.grid.g2', ranked.map((r, i) => matchCard(r, i + 1)))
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

function matchCard(r, rank) {
  const m = r.mentor;
  const card = el('div.card.xcard', { onclick: () => navigate(`/mentor/${m.id}`) },
    el('div.stripe', { style: { background: 'var(--g600)' } }),
    el('div.pad', { style: { position: 'relative' } },
      el('div.rank', `#${rank} MATCH`),
      el('div.row', { style: { alignItems: 'flex-start', marginTop: '10px' } },
        portrait(m, { size: 64 }),
        el('div', { style: { flex: 1, minWidth: 0 } },
          el('div.row.wrap', { style: { gap: '7px' } }, el('span.ttl', m.name), verifiedBadge(m)),
          el('div.meta', m.occupation),
          el('div.row.wrap', { style: { gap: '6px', marginTop: '6px' } },
            stars(m.rating), el('b', { style: { fontSize: '12.5px' } }, m.rating.toFixed(1)),
            el('span', { style: { fontSize: '11.5px', color: 'var(--muted)' } }, `(${m.reviews})`),
            tierPill(m)))),
      coverageRow(r, m),
      el('div', { style: { marginTop: '12px' } },
        r.parts.map(([label, v, max]) => el('div.brkrow',
          el('span.lb', label),
          el('span.track', el('i', { style: { width: `${(v / max) * 100}%` } })),
          el('span.vl', `${v}/${max}`)))),
      el('div.trust',
        tbox(`${m.completion}%`, 'COMPLETION'),
        tbox(m.cancels12mo, 'CANCELS/12MO'),
        tbox(`~${m.replyHrs}h`, 'REPLY TIME')),
      el('div.why', el('ul', { style: { margin: 0, paddingLeft: '16px' } },
        r.why.slice(0, 4).map(w => el('li', w)))),
      el('div.row', { style: { marginTop: '13px' } },
        el('span.cost', el('span.u', 'Free · 45 min video')),
        el('div', { style: { flex: 1 } }),
        el('span.btn.p', 'View full profile →'))));
  return card;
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
