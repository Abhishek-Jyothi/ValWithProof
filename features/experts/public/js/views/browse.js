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
  const all = state.mentors ?? [];

  const domains = [...new Set(all.flatMap((m) => m.domains ?? []))].sort();
  const topics = [...new Set(all.flatMap((m) => m.expertise ?? []))].sort();

  const paint = () => {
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

    const nowCount = all.filter(isAvailableNow).length;

    const card = (m) => {
      const now = isAvailableNow(m);
      return el('div.card.mcard.browse-card',
        now ? el('div.livebar', el('span.livedot'), 'At their desk now — ring them instead of booking') : null,
        el('div.pad',
          el('div.row', { style: { alignItems: 'flex-start', gap: '13px' } },
            portrait(m, { size: 54, round: true }),
            el('div.grow',
              el('div.ttl', m.name),
              el('div.meta', [m.occupation, m.company].filter(Boolean).join(' · ')),
              el('div.row.wrap', { style: { gap: '6px', marginTop: '7px' } },
                tierPill(m), verifiedBadge(m),
                m.rating ? el('span.tag', stars(m.rating), ` ${m.rating.toFixed(1)}`) : null,
                el('span.tag', `${m.sessions ?? 0} meetings`))),
            el('div', { style: { textAlign: 'right' } },
              el('div', { style: { fontWeight: '800', fontSize: '15px' } },
                m.priceMode === 'paid' && m.sessionPriceInr
                  ? `₹${Number(m.sessionPriceInr).toLocaleString('en-IN')}`
                  : 'Free'),
              el('div.help', { style: { marginTop: '2px' } }, `${m.sessionMins ?? 45} min`))),

          m.bio ? el('p.help', { style: { marginTop: '10px', lineHeight: '1.55' } }, m.bio) : null,

          el('div.row.wrap', { style: { gap: '5px', marginTop: '9px' } },
            (m.expertise ?? []).slice(0, 3).map((t) => el('span.tag.g', t)),
            (m.domains ?? []).slice(0, 2).map((d) => el('span.tag', d))),

          el('div.row', { style: { marginTop: '13px', gap: '8px' } },
            el('button.btn', { onclick: () => navigate(`/mentor/${m.id}`) }, 'View profile & book'),
            now
              ? el('button.btn.p', { onclick: () => startInstant(m) }, 'Start now')
              : null,
            el('div', { style: { flex: '1' } }),
            el('button.btn.sm', { onclick: () => navigate(`/messages/${m.id}`) }, 'Message'))));
    };

    const paidCount = all.filter((m) => m.priceMode === 'paid').length;

    mount(root,
      /* The same hero band Find a mentor opens with, saying the other thing:
         that one ranks against your brief, this one is the whole list. Two
         different questions, and a directory that opens with a search box
         has already assumed you know which of them you are asking. */
      el('div.xhero', el('div.xhero-in',
        el('span.eyebrow', '◆ The whole directory'),
        el('h1', 'Every mentor, unranked.'),
        el('p',
          'Find a mentor scores this list against your brief and shows you the top of it. ',
          'This is all of it — because a ranking hides everybody below the fold and never ',
          'tells you where the fold was.'),
        el('div.xstats',
          el('div.xstat', el('b', all.length), el('span', 'Verified')),
          nowCount
            ? el('div.xstat.live', el('b', nowCount), el('span', 'At their desk'))
            : null,
          /* "Meet for free" stood here, counting the mentors who charge
             nothing. A mentor may still be free — that is their call and it
             still works — but a counter inviting founders to go and find one
             is the founder requesting a free meeting, which is the thing this
             app no longer does. What is left says the same fact from the side
             that is actually true of the marketplace: the price is the
             mentor's to set. */
          paidCount ? el('div.xstat', el('b', paidCount), el('span', 'Set their own price')) : null),
        el('div.xhero-act',
          nowCount
            ? el('button.btn.p', {
                onclick: () => { view.onlyNow = true; paint(); },
              }, `Show the ${nowCount} at their desk now`)
            : null,
          el('button.btn', { onclick: () => navigate('/match') }, 'Rank them against my brief')))),

      el('div.card.pad', { style: { marginBottom: '16px' } },
        el('div.row.wrap', { style: { gap: '9px' } },
          el('input.inp', {
            style: { flex: '1', minWidth: '220px' },
            placeholder: 'Search name, company, domain or topic…',
            value: view.q,
            oninput: (e) => { view.q = e.target.value; paint(); },
          }),
          el('select.inp', { style: { width: '190px' },
            onchange: (e) => { view.domain = e.target.value; paint(); } },
            el('option', { value: '' }, 'Any domain'),
            domains.map((d) => el('option', { value: d, selected: view.domain === d }, d))),
          el('select.inp', { style: { width: '200px' },
            onchange: (e) => { view.topic = e.target.value; paint(); } },
            el('option', { value: '' }, 'Any advisory area'),
            topics.map((t) => el('option', { value: t, selected: view.topic === t }, t))),
          el('select.inp', { style: { width: '160px' },
            onchange: (e) => { view.sort = e.target.value; paint(); } },
            [['fit', 'Most established'], ['rating', 'Highest rated'],
             ['sessions', 'Most meetings'], ['experience', 'Most experience']]
              .map(([v, label]) => el('option', { value: v, selected: view.sort === v }, label))),
          el('button', {
            class: `chip${view.onlyNow ? ' on' : ''}`,
            onclick: () => { view.onlyNow = !view.onlyNow; paint(); },
          }, 'At their desk')),
        (view.q || view.domain || view.topic || view.onlyNow)
          ? el('div.row', { style: { marginTop: '10px' } },
              el('span.help', { style: { marginTop: '0' } },
                `${list.length} of ${all.length} mentors`),
              el('div', { style: { flex: '1' } }),
              el('button.btn.sm', {
                onclick: () => { view.q = ''; view.domain = ''; view.topic = ''; view.onlyNow = false; paint(); },
              }, 'Clear filters'))
          : null),

      list.length
        ? el('div.grid', { style: { gap: '13px' } }, list.map(card))
        : all.length
          ? empty('search', 'No mentor matches those filters.', 'Clear one and try again.')
          : empty('user', 'No verified mentors yet.',
              'Mentors appear here once an administrator verifies their application.'));
  };

  paint();

  /* Available-now expires on its own, so the page has to notice. Cheap: it
     re-reads the mentors the store already holds.

     Stopping it is the router's job, not this timer's. The old guard asked
     `root.isConnected`, and #view is never disconnected — mount() swaps its
     children and leaves the element in the document — so the answer was
     always true and this interval outlived the page that started it. It went
     on repainting Browse over whatever tab the founder had opened since,
     every eight seconds, which is exactly what it looked like. */
  let gone = false;
  const tick = setInterval(async () => {
    try {
      const fresh = await api.mentors();
      if (Array.isArray(fresh)) state.mentors = fresh;
    } catch { /* the next tick tries again */ }
    /* The await above is long enough for the founder to have left, so this
       is checked after it as well as before. */
    if (!gone) paint();
  }, 8000);

  onLeave(() => { gone = true; clearInterval(tick); });
}
