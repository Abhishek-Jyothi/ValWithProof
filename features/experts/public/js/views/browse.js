/* Browse mentors — the whole verified directory, not a ranked shortlist.

   "Find a mentor" answers a question you already have: here is my brief, who
   fits it. This answers the other one — who is here at all. They are different
   jobs and a ranked list is bad at the second, because ranking hides everybody
   below the fold and never says what the fold was.

   Everything on this page is the same record the shortlist ranks, read through
   the same store, so a mentor verified a minute ago appears in both. */

import { el, mount } from '../dom.js';
import { state } from '../store.js';
import { portrait } from '../portrait.js';
import { stars, tierPill, verifiedBadge, empty } from '../format.js';
import { navigate, onLeave } from '../router.js';
import { api } from '../api.js';
import { catalogCard, catalogGrid } from '../catalog.js';

/* Kept between visits within the session, so going into a profile and coming
   back does not throw away the filter you just set. */
const view = { q: '', domain: '', topic: '', sort: 'fit', onlyNow: false };

const isAvailableNow = (m) => (m.availableUntil ?? 0) > Date.now();

/* ── ringing somebody from the directory ────────────────────────────────
   This row used to POST `/api/meetings` itself: mint a room, open it in a new
   tab, leave a toast. That is the behaviour the instant handshake exists to
   replace — nobody had agreed to anything, the founder sat in a room alone,
   and because no request existed there was no clock, no Cancel and nothing to
   refund.

   The profile page has done it properly for a while. This is the same button
   in a different place, so it is now the same call: see call.js. */
/* The founder now chooses how long the mentor has to confirm, so "Start now"
   opens the profile with Instant already selected rather than asking with a
   window nobody picked. */
const startInstant = (m) => {
  state.wantInstant = m.id;
  navigate(`/mentor/${m.id}`);
};

export function browseView(root) {
  let all = state.mentors ?? [];

  const domainsOf = (list) => [...new Set(list.flatMap((m) => m.domains ?? []))].sort();
  const topicsOf = (list) => [...new Set(list.flatMap((m) => m.expertise ?? []))].sort();

  /* What a repaint would actually show. The background re-read below compares
     this before and after, and draws nothing when it is the same — which is
     almost always. "At their desk" is folded in because it expires on its own
     clock without the record changing. */
  const signature = (list) => JSON.stringify(list.map((m) => [m, isAvailableNow(m)]));

  /* The filter bar is built ONCE and never redrawn. It used to be rebuilt on
     every keystroke and on every background refresh, and a rebuilt <input>
     is a new element: the founder lost focus and the caret mid-word. Only the
     results below it are repainted. */
  const countHost = el('div');
  const resultsHost = el('div');
  const domainSel = el('select.inp', { style: { width: '190px' },
    onchange: (e) => { view.domain = e.target.value; paint(); } });
  const topicSel = el('select.inp', { style: { width: '200px' },
    onchange: (e) => { view.topic = e.target.value; paint(); } });
  const nowChip = el('button', {
    class: `chip${view.onlyNow ? ' on' : ''}`,
    onclick: () => { view.onlyNow = !view.onlyNow; nowChip.classList.toggle('on', view.onlyNow); paint(); },
  }, 'At their desk');
  const search = el('input.inp', {
    style: { flex: '1', minWidth: '220px' },
    placeholder: 'Search name, company, domain or topic…',
    value: view.q,
    oninput: (e) => { view.q = e.target.value; paint(); },
  });

  let optionsKey = '';
  const paintOptions = () => {
    const domains = domainsOf(all), topics = topicsOf(all);
    const key = JSON.stringify([domains, topics]);
    if (key === optionsKey) return;
    optionsKey = key;
    mount(domainSel,
      el('option', { value: '' }, 'Any domain'),
      domains.map((d) => el('option', { value: d, selected: view.domain === d }, d)));
    mount(topicSel,
      el('option', { value: '' }, 'Any advisory area'),
      topics.map((t) => el('option', { value: t, selected: view.topic === t }, t)));
  };

  /* No hero band. This page is the catalog: a search-and-filter bar and
     the cards. The explanation that used to sit above it ("Every mentor,
     unranked…") pushed the first mentor below the fold on a laptop. */
  mount(root,
    el('div.card.pad', { style: { marginBottom: '16px' } },
      el('div.row.wrap', { style: { gap: '9px' } },
        search,
        domainSel,
        topicSel,
        el('select.inp', { style: { width: '160px' },
          onchange: (e) => { view.sort = e.target.value; paint(); } },
          [['fit', 'Most established'], ['rating', 'Highest rated'],
           ['sessions', 'Most meetings'], ['experience', 'Most experience']]
            .map(([v, label]) => el('option', { value: v, selected: view.sort === v }, label))),
        nowChip),
      countHost),
    resultsHost);

  const paint = () => {
    paintOptions();
    const q = view.q.trim().toLowerCase();
    let list = all.filter((m) => {
      if (view.onlyNow && !isAvailableNow(m)) return false;
      if (view.domain && !(m.domains ?? []).includes(view.domain)) return false;
      if (view.topic && !(m.expertise ?? []).includes(view.topic)) return false;
      if (!q) return true;
      return [m.name, m.occupation, m.company, ...(m.domains ?? []), ...(m.expertise ?? [])]
        .filter(Boolean).some((v) => String(v).toLowerCase().includes(q));
    });

    list = list.slice().sort((a, b) => {
      /* Whoever is free right now goes first whatever the sort — it is the one
         fact with an expiry on it. */
      const an = isAvailableNow(a), bn = isAvailableNow(b);
      if (an !== bn) return an ? -1 : 1;
      if (view.sort === 'rating') return (b.rating ?? 0) - (a.rating ?? 0);
      if (view.sort === 'sessions') return (b.sessions ?? 0) - (a.sessions ?? 0);
      if (view.sort === 'experience') return (b.years ?? 0) - (a.years ?? 0);
      return (b.rating ?? 0) * 20 + (b.sessions ?? 0) - ((a.rating ?? 0) * 20 + (a.sessions ?? 0));
    });

    /* The catalog card — the same one the shortlist and the profile use. */
    const card = (m) => catalogCard(m, { onInstant: startInstant });

    mount(countHost,
      (view.q || view.domain || view.topic || view.onlyNow)
        ? el('div.row', { style: { marginTop: '10px' } },
            el('span.help', { style: { marginTop: '0' } },
              `${list.length} of ${all.length} mentors`),
            el('div', { style: { flex: '1' } }),
            el('button.btn.sm', {
              onclick: () => {
                view.q = ''; view.domain = ''; view.topic = ''; view.onlyNow = false;
                search.value = ''; domainSel.value = ''; topicSel.value = '';
                nowChip.classList.remove('on');
                paint();
              },
            }, 'Clear filters'))
        : null);

    mount(resultsHost,
      list.length
        ? catalogGrid(list.map(card), { cols: 2 })
        : all.length
          ? empty('search', 'No mentor matches those filters.', 'Clear one and try again.')
          : empty('user', 'No verified mentors yet.',
              'Mentors appear here once an administrator verifies their application.'));
  };

  paint();
  let shown = signature(all);

  /* Available-now expires on its own, so the page has to notice. The mentors
     are re-read in the background and the results are repainted ONLY when
     something a founder could see has changed. This used to repaint the whole
     page — filter bar, cards, entrance animation — every eight seconds whether
     or not anything had changed, which is what "the site keeps refreshing"
     was. Skipped while the tab is hidden; nobody is looking.

     Stopping it is the router's job, not this timer's. #view is never
     disconnected — mount() swaps its children — so `onLeave` is what ends it. */
  let gone = false;
  const tick = setInterval(async () => {
    if (gone || document.hidden) return;
    try {
      const fresh = await api.mentors();
      if (Array.isArray(fresh)) { state.mentors = fresh; all = fresh; }
    } catch { /* the next tick tries again */ }
    /* The await above is long enough for the founder to have left, so this
       is checked after it as well as before. */
    if (gone) return;
    const next = signature(all);
    if (next !== shown) { shown = next; paint(); }
  }, 15000);

  onLeave(() => { gone = true; clearInterval(tick); });
}
