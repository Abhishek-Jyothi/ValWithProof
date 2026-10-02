/* Mentor profile — proof, history, slot picker, booking. */

import { el, mount } from '../dom.js';
import { icon } from '../icons.js';
import { api } from '../api.js';
import { state, refresh } from '../store.js';
import { portrait } from '../portrait.js';
import { stars, atOffset, upcomingDays, dateKey, dateLabel, DAY_NAMES,
         empty, errorBar, spinner, priceRange, linkOrText } from '../format.js';
import { toast, openModal, closeModal } from '../ui.js';
import { navigate, viewToken, isStale } from '../router.js';
import { withPayment } from '../pay.js';
import { ringMentor } from '../call.js';
import { catalogCard, catalogGrid } from '../catalog.js';

/* Which part of the founder's day an hour falls in. The boundaries are the
   ones people use when they say "morning" — not thirds of a clock.

   Module scope, with MONTH_NAMES below it, for the same hoisting reason spelled
   out on cellKey(): everything inside mentorView is reached from the render()
   near the top of it, so a `const` declared further down is still in its
   temporal dead zone when it is first needed. Module-level consts are
   evaluated when the file loads and are always safe. */
/* Are the founder and the mentor on the same clock? A tolerance rather than
   equality, because offsets are fractional — IST is +5.5 — and two records
   holding 5.5 and 5.500000001 describe one zone to anybody reading a time.

   Where it is true the mentor's column is dropped entirely: "10:30 AM ·
   10:30 AM for Priya" is one fact printed twice, and a reader who sees the
   same number in two places looks for the difference between them. */
const sameZone = (a, b) => Math.abs((Number(a) || 0) - (Number(b) || 0)) < 0.01;

const PARTS = [
  ['Morning', (h) => h < 12],
  ['Afternoon', (h) => h >= 12 && h < 17],
  ['Evening', (h) => h >= 17],
];

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December'];

const MONTH_ABBR = MONTH_NAMES.map(m => m.slice(0, 3));

/* ── dates as YYYY-MM-DD strings ────────────────────────────────────────────
   Every date in the scheduler is a plain `YYYY-MM-DD` string in the FOUNDER'S
   own zone — `s.localDate` off buildSlots — and never a Date object. That is
   deliberate: a Date carries a time and a zone, and every bug this picker has
   ever had came from one of those two travelling somewhere it was not wanted.

   Arithmetic goes through UTC midnight, which has no daylight-saving
   transitions to fall into, and comes straight back out as a string. */

const VIEWS = ['day', 'week', 'month'];
const VIEW_KEY = 'vwp.slotView';

function readView() {
  try {
    const saved = localStorage.getItem(VIEW_KEY);
    if (VIEWS.includes(saved)) return saved;
  } catch { /* storage blocked — the default is a fine answer */ }
  return 'month';
}

function saveView(v) {
  try { localStorage.setItem(VIEW_KEY, v); } catch { /* nothing to do about it */ }
}

const dayMs = (d) => Date.parse(`${d}T00:00:00Z`);
const asKey = (ms) => new Date(ms).toISOString().slice(0, 10);
const addDays = (d, n) => asKey(dayMs(d) + n * 86_400_000);

/* Monday of the week containing `d`. Monday-first because a working week is,
   and getUTCDay() is Sunday-first, so Sunday's six days back come from (0+6)%7. */
const weekStart = (d) => addDays(d, -((new Date(dayMs(d)).getUTCDay() + 6) % 7));

/* "Tuesday 25 August" / "Tue 25 Aug" — read off UTC fields so the string
   describes the date it was given rather than the reader's own midnight. */
const longDate = (d) => new Date(dayMs(d)).toLocaleDateString('en-GB',
  { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const shortDate = (d) => new Date(dayMs(d)).toLocaleDateString('en-GB',
  { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

/** "25–31 Aug 2026", collapsing the half that both ends share. */
function weekLabel(start) {
  const end = addDays(start, 6);
  const [ys, ms, ds] = start.split('-').map(Number);
  const [ye, me, de] = end.split('-').map(Number);
  if (ys === ye && ms === me) return `${ds}–${de} ${MONTH_ABBR[ms - 1]} ${ys}`;
  if (ys === ye) return `${ds} ${MONTH_ABBR[ms - 1]} – ${de} ${MONTH_ABBR[me - 1]} ${ys}`;
  return `${ds} ${MONTH_ABBR[ms - 1]} ${ys} – ${de} ${MONTH_ABBR[me - 1]} ${ye}`;
}

/* What a session includes, in one place. It was two copies of the same five
   rows — one in the rail, one in the booking card — which is how a list ends
   up saying two different things about the same product. */
const INCLUDED = (mins) => [
  ['video',   `${mins} minutes on video — link created instantly`],
  ['message', 'Direct messages with your mentor, before and after'],
  ['doc',     'They read your brief before you meet'],
  ['lock',    'Only after confirming the NDA for your meeting'],
  ['repeat',  'Cancel any time before it starts'],
];

export async function mentorView(root, id) {
  /* This view fetches before it paints, and a founder who presses Back while
     that fetch is in flight has already been given another view. Painting
     then would drop a profile on top of it. The token says which render this
     is; anything after an await checks it before touching the DOM. */
  const token = viewToken();
  mount(root, spinner('Loading profile…'));

  let m;
  try {
    m = await api.mentor(id);
  } catch (err) {
    if (isStale(token)) return;
    return mount(root, errorBar(err), empty('search', 'Mentor not found.',
      el('button.btn.p', { onclick: () => navigate('/match') }, 'Back to matching')));
  }
  if (isStale(token)) return;

  const account = state.account;
  const hours = state.brief?.win ?? account.workingHours ?? [9, 22];
  let bar, requestBtn;
  /* True when the founder is on the scheduled path and this mentor has not a
     single future hour open — see bookingCard(). The whole booking column is
     worded around a calendar, and on a mentor with an empty one every one of
     those sentences points at nothing. */
  let askForTime = false;
  const picks = new Set();
  /* Which day the calendar is showing times for. Set on first paint to the
     earliest day that has any, and remembered across repaints so choosing a
     time does not bounce the founder back to the start of the month. */
  let selectedDay = null;
  /* How the founder is browsing those days: 'day', 'week' or 'month'. Three
     scales for three questions, and a founder arrives with one of them:

       month  "when is this person around at all?"  — the widest view, and the
              default, because somebody who has never seen this mentor's
              calendar is asking that one first.
       week   "what does the week I care about look like?" — every open hour
              across seven days at once, which is the view that gets a meeting
              booked when both parties are busy.
       day    "which hour on THAT day?" — one day, full width, nothing else
              competing for the room.

     The choice is a preference, not state of this booking, so it outlives the
     view. localStorage is wrapped because a browser with site data blocked
     throws on the property access itself, and a founder who has locked their
     browser down should still get a slot picker. */
  let view = readView();
  /* ── which of the three ways to meet ─────────────────────────────────
     'scheduled' is a time picked off the calendar; 'instant' is now. Which
     of the two the founder is asking for changes what the Request button
     does and whether it needs a slot, and it is state of THIS visit rather
     than a preference — a founder who wanted an instant meeting yesterday
     is not asking for one today — so unlike `view` it is not persisted.

     There is no third value. "Paid" and "Free" are not choices a founder
     makes: the mentor sets their own price, and both of those options
     resolve to a scheduled meeting that either costs money or does not.
     Showing them as separate rows is honest about what the founder is
     buying; storing them as separate states would be pretending the founder
     picks the price. */
  /* Browse's "Start now" lands here with Instant already chosen, so the
     founder writes the goal and asks on one screen. */
  /* Since the profile became three tabs and a Book Session button, the
     instant option lives inside the booking sheet — so arriving with Instant
     chosen has to OPEN that sheet, or "Start now" lands on a profile with
     nothing asked and the founder has to find the button themselves. */
  const arrivedInstant = state.wantInstant === m.id;
  let meetKind = arrivedInstant ? 'instant' : 'scheduled';
  if (arrivedInstant) state.wantInstant = null;
  /* The catalog card's "Book a Session" lands here and opens the booking
     sheet straight away, the way "Start now" opens it on Instant. */
  const arrivedToBook = !arrivedInstant && state.wantBook === m.id;
  if (state.wantBook) state.wantBook = null;
  let topic = m.expertise?.[0] ?? 'Advisory';
  let goal = state.brief?.idea ?? '';

  /* ── what this founder may already do with this mentor ────────────────
     Asked before anything is clicked, so the Message and Book buttons can
     say what they cost. A button that looks free and then opens a payment
     sheet is the second-worst thing a marketplace can do; the worst is a
     price that grows at the checkout, which the quote below already
     prevents.

     Null until it answers, and null means "we do not know yet" rather than
     "locked" — the page paints immediately and the labels settle a moment
     later, which is the right way round for something this small. */
  let access = null;

  /* ── may this founder ring this mentor right now ──────────────────────
     This page used to answer that itself, out of `m.availableUntil` — the
     presence window off the directory record. That field knows one thing:
     is the mentor's console open. It is the right answer for a stranger
     deciding whether to interrupt somebody, and it was the wrong answer in
     the one case where these two had already agreed to meet: during a
     session they had booked and paid for, the Instant row sat greyed out
     saying "they are not at their desk".

     The server answers instead, because the other half of it — a confirmed
     booking whose hour has arrived — lives in a store this browser cannot
     read. Null until it replies, and null falls back to the presence field,
     so the row is never blank while the round trip is in flight.

     Re-asked on a slow timer: a booked slot can BEGIN while this page is
     open, and the option turning itself on at the hour is the whole point. */
  let instantReady = null;

  /* ── what the platform says about this mentor ─────────────────────────
     Verification and whether they have signed the Mentor Confidentiality
     Agreement, from gateway/security.js. Null until it answers; the page
     paints from the registry flags in the meantime, which say the same
     thing about verification and nothing about the NDA. */
  let trust = null;

  /* ── which tab, and is the booking sheet up ───────────────────────────
     The profile used to be one column of eight cards with a booking rail
     beside it: everything a founder might want to know, all of it on screen
     at once, and the calendar taking a third of the page whether or not
     anybody had decided to book. Three tabs and a button is the shape of
     the decision instead — read about them, check when they are around,
     read what other founders said, and THEN open the booking.

     `tab` is state of this visit and is not persisted. A founder who read
     the reviews last time is not asking for reviews first this time. */
  let tab = 'overview';
  let sheetOpen = false;
  let sheetBody = null;

  render();
  if (arrivedInstant) openBookSheet('instant');
  else if (arrivedToBook) openBookSheet();

  fetch(`/api/security/trust/${encodeURIComponent(m.id)}`,
    { cache: 'no-store', credentials: 'same-origin' })
    .then(r => (r.ok ? r.json() : null))
    .then(t => { if (t && !isStale(token)) { trust = t; render(); } })
    .catch(() => { /* the safety card says what it can without it */ });

  fetch(`/api/expert/access?mentorId=${encodeURIComponent(m.id)}&mins=${m.sessionMins ?? 45}`,
    { cache: 'no-store', credentials: 'same-origin' })
    .then(r => (r.ok ? r.json() : null))
    .then(a => { if (a && !isStale(token)) { access = a; render(); } })
    .catch(() => { /* the buttons stay on their neutral labels */ });

  askInstantReady();
  const readyTimer = setInterval(() => {
    if (isStale(token)) { clearInterval(readyTimer); return; }
    askInstantReady();
  }, 60_000);

  function askInstantReady() {
    fetch(`/api/instant/ready?mentorId=${encodeURIComponent(m.id)}`,
      { cache: 'no-store', credentials: 'same-origin' })
      .then(r => (r.ok ? r.json() : null))
      .then(d => {
        if (!d || isStale(token)) return;
        /* Only repaint when the answer CHANGED. A render on every poll would
           throw away a half-filled goal field and a slot the founder had
           picked, once a minute, for as long as they sat on the page. */
        const before = instantReady && `${instantReady.ready}:${instantReady.reason}`;
        instantReady = d;
        if (before !== `${d.ready}:${d.reason}`) render();
      })
      .catch(() => { /* the row falls back to the presence field */ });
  }

  function render() {
    mount(root,
      el('div.crumb.mp-crumb',
        el('button', { onclick: () => navigate('/match') }, 'Mentors'),
        el('span.mp-sep', icon('chevright', 14)),
        el('span', { style: { color: 'var(--ink)', fontWeight: 600 } }, m.name),
        el('div', { style: { flex: 1 } }),
        /* Message before you book. A founder with one question does not need
           a calendar slot for it, and a mentor answering it is how most of
           these conversations start. Opening the thread is idempotent — the
           button can be pressed twice without producing two inboxes.

           The label used to turn into "Message · paid" once `access`
           answered. A padlock on a button is a claim that the thing behind it
           is shut, and what is actually behind this one is a thread that opens
           and a note saying the mentor answers it as part of a paid session —
           which is a different sentence and a better one. The button says what
           it does; the sheet it opens says what it costs. */
        el('button.btn.sm.mp-crumbbtn', {
          onclick: () => navigate(`/messages/${m.id}`),
        }, icon('message', 16), 'Message'),
        el('button.btn.sm.mp-crumbbtn', { onclick: () => navigate('/match') }, icon('arrowleft', 16), 'Back')),
      hero(),
      accessBar(),
      tabsBar(),
      tab === 'overview' ? el('div.grid.profile-grid.mp-grid',
        el('div.profile-main',
          aboutCard(), helpCard(), proofCard(), careerCard(), quotesCard(),
          safetyCard(), verificationCard(), contactCard()),
        el('div.profile-side', bookRail())) : null,
      tab === 'availability' ? availabilityPanel() : null,
      tab === 'reviews' ? reviewsPanel() : null,
      similarSection());

    /* The sheet lives in #modal-root, outside the tree mount() just replaced,
       so it survives a render — but its contents are built from the same
       state the page is, and the option rows inside it call render() when the
       founder switches between scheduled and instant. Repaint it here or it
       shows the choice they just changed away from. */
    paintSheet();
  }

  /* Three tabs, and the third one exists even when it is empty.

     Reviews is the tab a founder about to spend money looks for first, and
     a profile that simply does not offer it reads as a profile hiding one.
     It is there on every mentor, and on a new one it says so in a sentence
     rather than by being absent. */
  function tabsBar() {
    const TABS = [
      ['overview', 'Overview'],
      ['availability', 'Availability'],
      ['reviews', Number(m.reviews) > 0 ? `Reviews (${m.reviews})` : 'Reviews'],
    ];
    return el('div.ptabs', { role: 'tablist', 'aria-label': `About ${m.name}` },
      TABS.map(([key, label]) => el('button.ptab', {
        role: 'tab',
        'aria-selected': String(tab === key),
        class: tab === key ? 'ptab on' : 'ptab',
        onclick: () => { if (tab !== key) { tab = key; render(); } },
      }, label)));
  }

  function hero() {
    /* The badge says what was checked and nothing more. It was a constant —
       "ID · LinkedIn · Company verified" — printed above a Verification card
       that listed two of those three as Pending, which is the one place on
       this page a founder cannot afford to be told something untrue. */
    const checked = [['ID', m.idVerified], ['LinkedIn', m.linkedinVerified], ['Company', m.companyVerified]]
      .filter(([, ok]) => ok).map(([k]) => k);
    const hasHistory = Number(m.sessions) > 0;
    const hasReviews = Number(m.reviews) > 0;
    const years = Number(m.years) > 0 ? `${m.years} yrs` : (m.band || '—');
    const role = [m.occupation, m.company].filter(Boolean).join(' · ');
    /* Where they are, which the record has had all along and the profile has
       never shown. It matters more here than on most marketplaces: this one
       sells a live conversation, so "Hyderabad" is really a statement about
       what hours this person is awake, and the timezone beside it says so. */
    const place = [m.geos?.[0], m.tz].filter(Boolean).join(' · ');

    /* Light hero, from Abhishek's sample (2 Oct 2026): square photo, three
       coloured badges, stats split by hairlines, icon buttons. */
    return el('div.hero.mp-hero',
      el('div.mp-photo', portrait(m, { size: 150 })),
      el('div.hero-main',
        el('div.row.wrap.mp-badges',
          heroTag('briefcase', 'Business mentor', 'n'),
          heroTag(checked.length ? 'check' : 'clock',
            checked.length ? `${checked.join(' · ')} verified` : 'Verification in progress',
            checked.length ? 'ok' : 'n'),
          trust?.nda?.signed ? heroTag('lock', 'NDA signed', 'nda') : null),
        el('h1', m.name),
        role ? el('div.role', role) : null,
        place ? el('div.hero-place', icon('pin', 15), place) : null,
        el('div.kv',
          /* A new mentor has no rating, not a rating of zero, and has no
             completion record rather than a perfect one. Printing 0.0★ and
             100% for somebody with no sessions reads as a bad review and a
             flawless history at the same time. */
          kv(hasReviews ? `${m.rating.toFixed(1)}★` : 'New', hasReviews ? `${m.reviews} REVIEWS` : 'NO REVIEWS YET'),
          kv(years, 'EXPERIENCE'),
          kv(m.sessions, 'MEETINGS'),
          kv(hasHistory ? `${m.completion}%` : '—', 'COMPLETION')),
        /* Tier used to be the fifth stat. It is an internal pricing band, it
           means nothing to a founder, and printed beside a rating it reads as
           a ranking of the person. It still appears — once, on the booking
           sheet, next to the price it actually explains. */
        el('div.hero-acts',
          el('button.btn.p.hero-book', { onclick: () => openBookSheet() }, icon('calendar', 18), 'Book Session'),
          el('button.btn.mp-ghost', { onclick: () => navigate(`/messages/${m.id}`) },
            icon('message', 18), `Message ${m.name.split(' ')[0]}`),
          m.linkedin
            ? el('a.btn.mp-li', { href: m.linkedin, target: '_blank', rel: 'noopener noreferrer', 'aria-label': `${m.name} on LinkedIn (opens in a new tab)` }, liLogo(20), 'LinkedIn ↗')
            : null)));
  }

  /* The one line that answers "what is this going to cost me and what do I
     get", stated at the top of the profile rather than at a checkout.

     Three states, and each one is a different sentence:
       free           nothing to say about money, so it says what is included
       paid, unpaid   the price, and that one payment covers both things
       paid, paid     what they already own, so they stop wondering
  */
  function accessBar() {
    if (!access) return null;
    /* The bar is the sample's info strip: icon disc, text, hairline, price. */

    if (!access.isPaid) {
      return el('div.accessbar.open',
        el('span.lock.mp-info', icon('info', 20)),
        el('span.grow',
          el('b', `${m.name.split(' ')[0]} meets founders for free.`),
          ' Message them, or pick a time below and send the request — nothing to pay and no card to add.'),
        el('span.pricetag', 'Free', el('small', `${m.sessionMins ?? 45} min`)));
    }

    if (access.chat) {
      const bought = access.sessionsBought ?? 1;
      return el('div.accessbar.open',
        el('span.lock.mp-info', icon('info', 20)),
        el('span.grow',
          el('b', 'You have already paid for a session with them.'),
          ` Your conversation is open for good — ${bought} session${bought === 1 ? '' : 's'} bought so far. `,
          access.meeting
            ? 'One is unused, so your next booking costs nothing more.'
            : 'Booking another session is a new payment.'),
        el('span.pricetag',
          access.quote?.display?.total ?? '—',
          el('small', 'next session')));
    }

    /* A paid mentor whose founder has not paid yet.
       This used to open with a padlock and the sentence "X charges for their
       time", which described the page as shut. It never was: this whole
       profile — the proof, the history, the verification record, the
       availability, the price itself — is open to anyone signed in, and the
       only thing money buys is the session at the end of it.

       A padlock at the top of a page that is not locked costs a founder the
       thing the page exists to give them. They came to decide whether this
       person is worth talking to; being told at the door that it will cost
       them makes them leave before they have read anything, and mentors lose
       the bookings they would have got from being read.

       So it says what is true, in the order it becomes true: everything here
       is free to read, and the price applies when you book. The tag still
       carries the number, because hiding the price would be the opposite
       mistake. */
    return el('div.accessbar.open',
      el('span.lock.mp-info', icon('info', 20)),
      el('span.grow',
        el('b', 'Everything on this page is free to read.'),
        ` ${m.name.split(' ')[0]} charges for the session itself — one payment covers the meeting `,
        el('b', 'and'),
        ' the conversation around it, before and after. ',
        'You see the whole price before you commit, and a session cancelled in time is refunded.'),
      el('span.pricetag',
        access.quote?.display?.total ?? '—',
        el('small', `per ${access.quote?.sessionMins ?? m.sessionMins ?? 45} min`)));
  }

  /* Two cards where there was one, and the split is the sample's: who this
     person is, then what they can do for you. They were one card called
     "About" holding a paragraph and three rows of tags, which is two
     different questions answered in one box — a founder reading the bio is
     deciding whether to trust them, and a founder reading the tags is
     deciding whether they are the right one. */
  function aboutCard() {
    const first = m.name.split(' ')[0];
    return psec('user', `Meet ${first}`, null,
      m.bio
        ? el('p.bio', m.bio)
        : el('p.help', { style: { marginTop: '8px' } },
          `${first} has not written a bio yet. Message them to ask what they help founders with.`));
  }

  /* Four groups, and every one of them is a field the registry has carried
     since it was written and this page has never shown: languages and the
     stages they work with were only ever used for matching. A founder who
     speaks Telugu and is pre-MVP is choosing on exactly those two things. */
  function helpCard() {
    const groups = [
      ['Advisory areas', m.expertise ?? [], 'span.tag'],
      ['Industries', m.domains ?? [], 'span.tag'],
      ['Founder stages', m.stages ?? [], 'span.tag'],
      ['Speaks', m.langs ?? [], 'span.tag'],
    ].filter(([, items]) => items.length);
    /* Nothing to say rather than four empty headings. */
    if (!groups.length) return null;
    return psec('target', 'Where they can help', null,
      groups.map(([title, items, tag], i) => el('div.helpgroup',
        { style: i ? { marginTop: '15px' } : null },
        el('h3', title),
        el('div.row.wrap', { style: { gap: '6px' } }, items.map(x => el(tag, x))))));
  }

  /* The rail, on the Overview tab. It is the booking CARD's summary and not
     the booking card: the price, what you get for it, and the button that
     opens the sheet. The calendar and the options live behind that button,
     because a profile is where you decide WHETHER to book and the sheet is
     where you decide what and when. */
  function bookRail() {
    const mins = m.sessionMins ?? 45;
    const paid = m.priceMode === 'paid' && Number(m.sessionPriceInr) > 0;
    const first = m.name.split(' ')[0];
    const slots = buildSlots();
    const next = slots[0];

    return el('div.card.railcard',
      el('div.pad',
        el('div.railprice',
          el('span.rp-big', paid ? `₹${Number(m.sessionPriceInr).toLocaleString('en-IN')}` : 'Free'),
          el('span.rp-per', `/ ${mins} min video call`)),
        priceRange(m)
          ? el('div.help', { style: { marginTop: '6px' } }, `Usually charges ${priceRange(m)} per ${mins} min`)
          : null,
        /* The one fact that decides whether the button is worth pressing,
           said before it is pressed. A booking sheet that opens onto an empty
           calendar is a door into a room with nothing in it. */
        el('div.railnext.mp-next',
          el('span.mp-next-ic', icon('calendar', 20)),
          next
            ? el('span', el('b', 'Next open slot'),
                el('span.mp-next-when', el('span.rn-dot.open'), `${longDate(next.localDate)}, ${next.mine}`))
            : el('span', el('b', 'No open hours right now. '),
                `Ask ${first} for a time and they usually open more.`)),
        availableNow()
          ? el('div.railnext', el('span.rn-dot.open'),
              el('span', el('b', 'At their desk now. '), 'An instant meeting can start in minutes.'))
          : null,
        el('button.btn.p.railbook', { onclick: () => openBookSheet() }, icon('calendar', 18), 'Book Session'),
        el('button.btn.railmsg', { onclick: () => navigate(`/messages/${m.id}`) },
          icon('message', 18), `Message ${first}`),
        el('div.railincl',
          INCLUDED(mins).map(([name, x]) =>
            el('div.row', { style: { gap: '12px', alignItems: 'flex-start' } },
              icon(name, 18), el('span', x))))));
  }

  /* ── the Availability tab ─────────────────────────────────────────────
     The sample shows a weekly pattern — "Mon–Sun, 9:00 AM – 5:00 PM, IST,
     30 days ahead". This product does not store a pattern; it stores the
     actual hours a mentor opened, per date. That is the better fact and it
     is the one shown, with the weekly shape DERIVED from it and labelled as
     what it is: the hours they have actually opened, not a promise.

     Read in the MENTOR's zone, deliberately. The slot picker in the sheet
     shows a founder their own clock, because that is what they have to be in
     the room at. This panel answers a different question — when is this
     person around — and that is a fact about their day, not yours. */
  function availabilityPanel() {
    const first = m.name.split(' ')[0];
    const off = Number.isFinite(m.tzOff) ? m.tzOff : 0;
    const byDow = new Map();          // 0=Mon … 6=Sun -> [hours]
    let lastAt = 0;
    for (const [dateKeyUtc, hoursUtc] of Object.entries(m.avail ?? {})) {
      const base = Date.parse(`${dateKeyUtc}T00:00:00Z`);
      if (Number.isNaN(base)) continue;
      for (const h of hoursUtc ?? []) {
        const at = base + h * 3600_000;
        if (at < Date.now()) continue;
        lastAt = Math.max(lastAt, at);
        const local = new Date(at + off * 3600_000);
        const dow = local.getUTCDay();      // 0 = Sunday, as DAY_NAMES is
        if (!byDow.has(dow)) byDow.set(dow, []);
        byDow.get(dow).push(local.getUTCHours() + local.getUTCMinutes() / 60);
      }
    }
    const hhmm = (v) => {
      const hh = Math.floor(v), mm = Math.round((v - hh) * 60);
      const ampm = hh < 12 ? 'AM' : 'PM';
      const h12 = hh % 12 === 0 ? 12 : hh % 12;
      return `${h12}:${String(mm).padStart(2, '0')} ${ampm}`;
    };
    const daysAhead = lastAt ? Math.max(1, Math.round((lastAt - Date.now()) / 86_400_000)) : 0;
    const anyOpen = byDow.size > 0;

    return el('div.grid.profile-grid',
      el('div.profile-main',
        el('div.card.pad',
          el('h2', 'When they are around'),
          anyOpen
            ? el('p.help', { style: { marginTop: '6px' } },
                `The hours ${first} has actually opened, in their own time — `
                + `${m.tz}. Times in the booking sheet are shown in yours.`)
            : el('p.help', { style: { marginTop: '6px' } },
                `${first} has not opened any hours yet. Message them and they usually do.`),
          anyOpen
            /* Monday first. DAY_NAMES is Sunday-first because that is what
               getUTCDay() returns, and a week that starts on Sunday is not
               how anybody in this product plans their working days. */
            ? el('div.availweek', [1, 2, 3, 4, 5, 6, 0].map((i) => {
                const name = DAY_NAMES[i];
                const hrs = byDow.get(i);
                return el('div.availrow', { class: hrs ? 'availrow on' : 'availrow' },
                  el('span.aw-day', name),
                  el('span.aw-hours', hrs
                    ? `${hhmm(Math.min(...hrs))} – ${hhmm(Math.max(...hrs) + 1)}`
                    : 'Not open'),
                  el('span.aw-count', hrs ? `${hrs.length} slot${hrs.length > 1 ? 's' : ''}` : ''));
              }))
            : null,
          anyOpen
            ? el('div.availfoot',
                el('span', `${m.tz}`),
                el('span', '·'),
                el('span', `Open ${daysAhead} day${daysAhead > 1 ? 's' : ''} ahead`),
                el('span', '·'),
                el('span', `${m.sessionMins ?? 45} min per session`))
            : null),
        /* The picker itself is not here. Browsing hours and booking one are
           the same act, and the sheet is where it happens — a calendar on a
           tab that cannot complete a booking is furniture. */
        el('div.card.pad.availcta',
          el('h3', anyOpen ? 'Found an hour that works?' : `Ask ${first} for a time`),
          el('p.help', anyOpen
            ? 'Open the booking sheet to pick it, say what you want to cover, and send the request.'
            : 'Mentors usually open more hours when a founder asks, and the thread stays open either way.'),
          el('div.row.wrap', { style: { gap: 'var(--s2)', marginTop: 'var(--s3)' } },
            anyOpen
              ? el('button.btn.p', { onclick: () => openBookSheet() }, 'Book Session')
              : el('button.btn.p', { onclick: () => navigate(`/messages/${m.id}`) },
                  `Message ${first}`)))),
      el('div.profile-side', bookRail()));
  }

  /* ── the Reviews tab ──────────────────────────────────────────────────
     There is no review TEXT in this product yet — the registry carries a
     rating, a count and a handful of reliability numbers, and nothing a
     founder wrote. So this panel shows exactly those and says plainly that
     written reviews are not there, rather than rendering an empty list under
     a heading and letting a founder conclude everyone hated the mentor. */
  function reviewsPanel() {
    const hasReviews = Number(m.reviews) > 0;
    const hasHistory = Number(m.sessions) > 0;
    const first = m.name.split(' ')[0];
    const stat = (big, small, note) => el('div.revstat',
      el('b', big), el('span', small), note ? el('i', note) : null);

    return el('div.grid.profile-grid',
      el('div.profile-main',
        el('div.card.pad',
          el('h2', 'What founders report'),
          hasReviews
            ? el('div.revhead',
                el('div.revbig', m.rating.toFixed(1)),
                el('div',
                  el('div.revstars', stars(m.rating)),
                  el('div.help', `${m.reviews} founder${m.reviews > 1 ? 's' : ''} rated `
                    + `${first} after meeting them`)))
            : el('p.help', { style: { marginTop: '6px' } },
                hasHistory
                  ? `${first} has taken ${m.sessions} meeting${m.sessions > 1 ? 's' : ''} here and has not been rated yet.`
                  : `${first} is new here. The numbers below are what the platform can vouch for; `
                    + 'the ratings start once founders have met them.'),
          el('div.revgrid',
            stat(hasHistory ? `${m.completion}%` : '—', 'Sessions completed',
              'Booked, confirmed and actually held'),
            stat(hasHistory ? `${m.onTime}%` : '—', 'On time', 'In the room at the booked hour'),
            stat(m.replyHrs ? `${m.replyHrs}h` : '—', 'Typical reply', 'To a founder’s first message'),
            stat(m.cancels12mo ?? 0, 'Cancellations', 'In the last 12 months'),
            stat(m.references ?? 0, 'References', 'Checked by the platform'),
            stat(m.sessions ?? 0, 'Meetings', 'On ValWithProof')),
          el('p.help', { style: { marginTop: 'var(--s4)' } },
            'Written reviews are not collected yet. Every number here is counted by the '
            + 'platform from meetings that happened on it, not entered by the mentor.'))),
      el('div.profile-side', bookRail()));
  }

  /* ── similar mentors ──────────────────────────────────────────────────
     Under every tab, because the question it answers — "is this the right
     person?" — is the question the whole page is for, and it is not answered
     by this page alone. A founder who reads a profile and decides no has
     nowhere to go but Back; three mentors who do the same work is the answer
     to the no.

     Scored in the browser, off the directory this app has already loaded.
     No server call and no ranking run: the pipeline ranks mentors against a
     founder's BRIEF, which is a different question from "who else does this
     work" and would give a different, worse answer here — the top of a brief
     ranking is the same three mentors on every profile.

     The weights say what similar means, in order: the same advisory areas
     first, because that is what a mentor is FOR; then the industries they
     have worked in; then the stage of company they work with. A mentor who
     shares one advisory area outranks one who shares three stages, which is
     right — "works with pre-MVP founders" is true of most of this list.
     ───────────────────────────────────────────────────────────────────── */
  function similarSection() {
    const overlap = (a, b) => {
      const B = new Set((b ?? []).map((x) => String(x).toLowerCase()));
      return (a ?? []).filter((x) => B.has(String(x).toLowerCase()));
    };
    const others = (state.mentors ?? []).filter((x) => x && x.id !== m.id);
    if (!others.length) return null;

    const LIMIT = 6;
    const scored = others
      .map((x) => {
        const areas = overlap(m.expertise, x.expertise);
        const inds  = overlap(m.domains, x.domains);
        const stgs  = overlap(m.stages, x.stages);
        return {
          x,
          shared: [...areas, ...inds, ...stgs],
          score: areas.length * 3 + inds.length * 2 + stgs.length,
        };
      })
      .sort((a, b) => b.score - a.score
        || (b.x.sessions ?? 0) - (a.x.sessions ?? 0)
        || (b.x.rating ?? 0) - (a.x.rating ?? 0)
        || String(a.x.name).localeCompare(String(b.x.name)));

    /* The similar ones first, then — so the row is never a dead end — the
       rest of the directory, most established first. A mentor with nothing
       in common is never labelled similar: they carry no "In common" tags and
       the heading says "More mentors" when nobody overlaps at all. */
    const picks = scored.slice(0, LIMIT);
    const anySimilar = picks.some((p) => p.score > 0);
    const first = m.name.split(' ')[0];

    return el('section.similar',
      el('div.similar-top',
        el('div.grow',
          el('h2', anySimilar ? 'Similar mentors' : 'More mentors on ValWithProof'),
          el('p.help', anySimilar
            ? `Matched on the advisory areas, industries and founder stages they share with ${first}.`
            : `Nobody else lists the same areas as ${first} yet — here is who else is in the directory.`)),
        /* The directory is the product sidebar's Browse mentors page now, so
           inside the shell this goes there rather than to an in-frame copy. */
        el('button.btn', { onclick: () => {
          if (window.parent !== window) { try { top.location.assign('/app/mentors'); return; } catch { /* standalone */ } }
          navigate('/catalog');
        } }, 'Browse all mentors →')),
      catalogGrid(picks.map(({ x, shared, score }) => catalogCard(x, {
        compact: true,
        shared: score > 0 ? shared : null,
        onInstant: (y) => { state.wantInstant = y.id; navigate(`/mentor/${y.id}`); },
      })), { cols: 3 }));
  }

  /* ── the booking sheet ────────────────────────────────────────────────
     Everything that used to sit permanently on the profile — the calendar,
     the three ways to meet, the price and the request button — behind one
     button. The two cards are unchanged; what changed is that a founder now
     opens them deliberately instead of scrolling past them.

     The sheet re-paints on render(), because the option rows inside
     bookingCard() call render() when the founder switches between scheduled
     and instant. Without that the sheet would show the old choice. */
  function openBookSheet(kind) {
    if (kind) meetKind = kind;
    sheetOpen = true;
    sheetBody = el('div.bs-body');
    const mins = m.sessionMins ?? 45;
    const paid = m.priceMode === 'paid' && Number(m.sessionPriceInr) > 0;
    const wrap = openModal(el('div.bs',
      el('div.bs-head',
        portrait(m, { size: 42 }),
        el('div.bs-who',
          el('b', `Book a session with ${m.name.split(' ')[0]}`),
          el('span', `${mins} min · ${paid ? `₹${Number(m.sessionPriceInr).toLocaleString('en-IN')}` : 'Free'}`
            + ` · ${m.tier.tier} · ${m.band}`)),
        el('button.bs-x', { onclick: closeBookSheet, 'aria-label': 'Close booking' }, '✕')),
      sheetBody));
    wrap.classList.add('bs-wrap');
    paintSheet();
    return wrap;
  }

  function closeBookSheet() {
    sheetOpen = false;
    sheetBody = null;
    closeModal();
  }

  function paintSheet() {
    if (!sheetOpen || !sheetBody) return;
    mount(sheetBody,
      el('div.bs-grid',
        el('div.bs-when',
          el('div.bs-step', el('span.bs-n', '1'), 'Pick a time'),
          schedulerCard()),
        el('div.bs-how',
          el('div.bs-step', el('span.bs-n', '2'), 'How you’ll meet'),
          bookingCard())));
  }

  /* Declarations, not const arrows — render() runs before this point. */
  function proofCard() {
    if (!m.wins?.length) return null;
    return psec('trend', 'Proof of impact', null,
      el('ul', { style: { margin: '10px 0 0', paddingLeft: '18px', fontSize: '13px', color: 'var(--ink2)' } },
        m.wins.map(w => el('li', { style: { marginBottom: '7px' } }, w))));
  }

  function careerCard() {
    if (!m.career?.length) return null;
    return psec('briefcase', 'Career history', null,
      el('ol.mp-tl', m.career.map(([yr, co, role]) =>
        el('li',
          el('span.mp-tl-yr', yr),
          el('div', el('b', co), el('div.mp-tl-role', role))))));
  }

  function quotesCard() {
    if (!m.quotes?.length) return null;
    return psec('message', 'What founders said', null,
      el('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '10px' } },
        m.quotes.map(([q, who]) => el('div', {
          style: { background: 'var(--g50)', border: '1px solid var(--line2)',
                   borderRadius: '11px', padding: '12px 14px' } },
          el('div', { style: { fontSize: '13px', fontStyle: 'italic' } }, `“${q}”`),
          el('div.help', { style: { marginTop: '5px' } }, `— ${who}`)))));
  }

  /* ══════════════════════════════════════════════════════════════════════
     Pick a time.

     This was a seven-column grid: one column per day, every published hour
     stacked inside it as a small button carrying two clock readings. It had
     three problems, and only the last one is cosmetic.

     1. IT SHOWED THE WRONG DAY. Availability is stored as a UTC date plus a
        UTC hour, and the grid used that UTC date as the column heading while
        printing the founder's LOCAL time inside the button. For a founder in
        IST every hour before 18:30 UTC lands on the next day — so "Mon" with
        "9:30 AM" in it was in fact Tuesday morning, and the grid said so only
        with a "+1" appended to the time in 9.5px type. A founder could offer
        three times, be confirmed, and turn up a day early.

        Slots are grouped by the founder's OWN date now — one instant, read on
        the founder's clock, and the calendar cell it appears in is the day
        their calendar would call it.

     2. IT ONLY EVER SHOWED SEVEN DAYS, and always the seven starting tomorrow,
        so an hour the mentor opened for later today was unreachable and an
        hour three weeks out could not be represented at all. A month grid has
        room for both; `firstMonthWith` opens on whichever month actually has
        something in it rather than on this one.

     3. It did not fit. Seven columns of stacked buttons is unusable under
        about 700px, which is most phones, and there was no fallback.

     Structure now: a month calendar to choose a DAY, then that day's hours as
     a list grouped by part of day. Two decisions instead of one compound one.

     `picks` still holds `${utcDateKey}|${utcHour}` — the server's own
     identifier for a slot, unchanged — so book() and the review sheet did not
     move. Only what a founder looks at changed.
     ══════════════════════════════════════════════════════════════════════ */

  /* Every published hour, resolved to a real instant and to both clocks.
     Built once per render rather than per cell: the old grid recomputed
     `atOffset` twice for every hour of every day it drew. */
  function buildSlots() {
    const taken = new Set(m.taken ?? []);
    const myOff = account.tzOff ?? 5.5;
    const theirOff = m.tzOff ?? 0;
    /* Half-hour offsets are real (IST is +5:30), so this is a tolerance rather
       than an equality — two offsets stored as 5.5 and 5.500000001 are the same
       zone as far as anybody reading a clock is concerned. */
    /* An hour that starts in the next few minutes cannot be offered to a
       stranger who has to accept it first. LEAD is the smallest gap that makes
       a request answerable. */
    const LEAD_MS = 60 * 60 * 1000;
    const out = [];

    for (const [dateKeyUtc, hoursUtc] of Object.entries(m.avail ?? {})) {
      const dayMs = Date.parse(`${dateKeyUtc}T00:00:00Z`);
      if (Number.isNaN(dayMs)) continue;
      for (const h of hoursUtc ?? []) {
        const at = dayMs + h * 3600_000;
        if (at < Date.now() + LEAD_MS) continue;      // already gone
        /* Shift the instant by the offset and read the UTC fields: that gives
           the wall clock in that zone without a timezone database. */
        const local = new Date(at + myOff * 3600_000);
        out.push({
          key: `${dateKeyUtc}|${h}`,
          at,
          localDate: local.toISOString().slice(0, 10),
          localHour: local.getUTCHours() + local.getUTCMinutes() / 60,
          mine: atOffset(h, myOff).t,
          taken: taken.has(`${dateKeyUtc}|${h}`),
          /* Null when the two of you are on the same clock — see sameZone. */
          theirsShown: sameZone(myOff, theirOff) ? null : atOffset(h, theirOff).t,
        });
      }
    }
    out.sort((a, b) => a.at - b.at);
    return out;
  }

  /* Is there one future hour a founder could actually pick? Every sentence in
     the booking column points at the calendar — "pick a time below" — and on
     a mentor who has opened nothing that is an instruction to do something
     impossible, under a button that can never enable. Recomputed per render
     rather than cached: buildSlots is a loop over a small object, and a slot
     that expires while the page is open should stop counting. */
  function hasOpenHours() { return buildSlots().length > 0; }

  /* Switch the booking column to Instant and put it in front of the founder.
     The rail is sticky on a laptop so it is already on screen there; on a
     phone it is a scroll away, which is what the scroll is for. */
  function goInstant() {
    /* This used to switch the rail to Instant and scroll to it. There is no
       rail to scroll to now: the booking is a sheet, and "start now" is a
       request to open it with that option already chosen. */
    if (sheetOpen) { meetKind = 'instant'; paintSheet(); return; }
    openBookSheet('instant');
  }

  function schedulerCard() {
    const slots = buildSlots();
    const byDay = new Map();
    for (const s of slots) {
      if (!byDay.has(s.localDate)) byDay.set(s.localDate, []);
      byDay.get(s.localDate).push(s);
    }
    const openDays = [...byDay.keys()].sort();
    const maxPicks = state.config.rules.maxTimeOptions;
    const first = m.name.split(' ')[0];

    /* Nothing to pick. This was a card the size of the calendar with one grey
       sentence in it — the furniture of a scheduler wrapped around the
       absence of one, which is most of the empty space this page had. It now
       says what is true, offers the two things that do work, and stops. */
    if (!openDays.length) {
      const published = Boolean(m.avail && Object.keys(m.avail).length);
      return el('div.card.pad', { id: 'pick-a-time' },
        el('h2', 'Pick a time'),
        el('div.noslots',
          el('span.noslots-ico', icon('calendar', 18)),
          el('div.noslots-main',
            el('div.noslots-line', published
              ? `Every hour ${first} opened has passed or been taken.`
              : `${first} has not opened any hours yet.`),
            el('p.help', { style: { marginTop: 'var(--s1)' } },
              'Ask them for a time — mentors usually open more when a founder asks, '
              + 'and the thread stays open whether they do or not.'),
            el('div.row.wrap', { style: { gap: 'var(--s2)', marginTop: 'var(--s3)' } },
              el('button.btn.p', { onclick: () => navigate(`/messages/${m.id}`) },
                `Message ${first}`),
              availableNow()
                ? el('button.btn.sm', { onclick: goInstant }, 'They are at their desk — ring them')
                : null))));
    }

    /* Open on the first month that has something in it, not on this one — a
       calendar that greets you empty is a calendar you assume is broken. */
    let cursor = monthOf(selectedDay ?? openDays[0]);
    if (!selectedDay) selectedDay = openDays[0];

    const card = el('div.card.pad', { id: 'pick-a-time' });
    paint();
    return card;

    function monthOf(dateStr) {
      const [y, mo] = dateStr.split('-').map(Number);
      return { y, mo: mo - 1 };
    }

    function paint() {
      mount(card,
        el('div.sched-top',
          el('h2', { style: { margin: 0 } }, 'Pick a time'),
          viewToggle()),
        el('p.help', { style: { marginBottom: '13px' } },
          sameZone(account.tzOff ?? 5.5, m.tzOff ?? 0)
            ? [`You and ${first} are both on ${m.tz ?? 'the same clock'}, so these times `,
               'mean the same thing to both of you. ']
            : ['Times are shown on ', el('b', 'your'), ` clock, with ${first}'s beside them. `],
          `Offer up to ${maxPicks} time${maxPicks > 1 ? 's' : ''} — `,
          'they confirm one of them.'),
        scale(),
        pickSummary(),
        el('div.divider', { style: { margin: '16px 0' } }),
        el('label.f', 'Meeting topic'),
        el('select.inp', { onchange: e => { topic = e.target.value; } },
          /* A mentor who has not listed advisory areas still has a topic —
             the default the booking falls back to — rather than an empty
             drop-down. */
          ((m.expertise ?? []).length ? m.expertise : [topic]).map(x =>
            el('option', { value: x, selected: topic === x }, x))),
        el('div', { style: { marginTop: '12px' } },
          el('label.f', 'What do you want out of this meeting?'),
          el('textarea.inp', {
            value: goal,
            placeholder: 'The idea, the proof you have, and the decision you are stuck on.',
            oninput: e => { goal = e.target.value; updateBar(); },
          })));
    }

    /* ── choosing the scale ─────────────────────────────────────────────── */

    /**
     * Day / Week / Month.
     *
     * A radiogroup rather than three buttons, because that is what it is: one
     * choice out of three, and a screen reader should say "Week, 2 of 3"
     * instead of reading three unrelated press-me controls. Arrow keys move
     * between them for the same reason.
     *
     * Switching never loses the founder's place. `selectedDay` is the anchor
     * all three views are drawn around — the month opens on its month, the
     * week on its week, the day on it — so Month → Week → Day narrows onto the
     * same date rather than resetting to whatever is earliest.
     */
    function viewToggle() {
      const labels = { day: 'Day', week: 'Week', month: 'Month' };
      const hint = {
        day: 'One day at a time',
        week: 'Seven days at once',
        month: 'The whole month',
      };
      return el('div.vtog', { role: 'radiogroup', 'aria-label': 'How to browse open times' },
        VIEWS.map((v, i) => el('button.vtog-b', {
          key: v,
          class: view === v ? 'on' : '',
          role: 'radio',
          'aria-checked': view === v ? 'true' : 'false',
          tabindex: view === v ? '0' : '-1',
          title: hint[v],
          onclick: () => setView(v),
          onkeydown: (e) => {
            const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1
              : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
            if (!step) return;
            e.preventDefault();
            setView(VIEWS[(i + step + VIEWS.length) % VIEWS.length], true);
          },
        }, labels[v])));
    }

    function setView(v, focus = false) {
      if (view === v) return;
      view = v;
      saveView(v);
      /* The month cursor follows the selected day. Without this, switching to
         Month after paging the week into October would open the calendar on
         whatever month was last looked at rather than on the day standing
         selected — the two would disagree about where the founder is. */
      cursor = monthOf(selectedDay);
      paint();
      if (focus) card.querySelector('.vtog-b.on')?.focus();
    }

    /** Whichever view is current, drawn at the scale it is named for. */
    function scale() {
      if (view === 'day') return el('div.sched.wide', dayPanel({ wide: true }));
      if (view === 'week') return el('div.sched.wide', weekPanel());
      return el('div.sched', calendar(), dayPanel());
    }

    /* ── the month ──────────────────────────────────────────────────────── */
    function calendar() {
      const { y, mo } = cursor;
      const firstOfMonth = new Date(Date.UTC(y, mo, 1));
      /* Monday-first, which is what a working week is. getUTCDay() is
         Sunday-first, so Sunday's six columns of padding come from (0+6)%7. */
      const lead = (firstOfMonth.getUTCDay() + 6) % 7;
      const days = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();

      const has = (n) => byDay.get(cellKey(y, mo, n));
      const prevOpen = openDays.some(d => d < `${String(y).padStart(4, '0')}-${String(mo + 1).padStart(2, '0')}-01`);
      const nextOpen = openDays.some(d => d > `${String(y).padStart(4, '0')}-${String(mo + 1).padStart(2, '0')}-${String(days).padStart(2, '0')}`);

      const step = (delta) => () => {
        const d = new Date(Date.UTC(y, mo + delta, 1));
        cursor = { y: d.getUTCFullYear(), mo: d.getUTCMonth() };
        paint();
      };

      return el('div.cal',
        el('div.cal-hd',
          el('button.cal-nav', {
            onclick: step(-1), disabled: !prevOpen,
            'aria-label': 'Previous month', title: prevOpen ? '' : 'Nothing open before this',
          }, '‹'),
          el('span.cal-mo', `${MONTH_NAMES[mo]} ${y}`),
          el('button.cal-nav', {
            onclick: step(1), disabled: !nextOpen,
            'aria-label': 'Next month', title: nextOpen ? '' : 'Nothing open after this',
          }, '›')),
        el('div.cal-grid',
          ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) =>
            el('span.cal-dow', { key: i }, d)),
          Array.from({ length: lead }, () => el('span.cal-pad')),
          Array.from({ length: days }, (_, i) => {
            const n = i + 1;
            const key = cellKey(y, mo, n);
            const open = has(n);
            const free = (open ?? []).filter(s => !s.taken).length;
            const chosen = (open ?? []).filter(s => picks.has(s.key)).length;
            if (!open || !free) {
              return el('span.cal-day.off', { title: open ? 'All taken' : '' }, n);
            }
            return el('button.cal-day', {
              class: (selectedDay === key ? 'on' : '') + (chosen ? ' has' : ''),
              title: `${free} time${free > 1 ? 's' : ''} open`,
              onclick: () => { selectedDay = key; paint(); },
            }, n, el('i.cal-mark'));
          })),
        el('div.cal-key',
          el('span', el('i.cal-mark'), 'Open'),
          el('span', el('i.cal-mark.sel'), 'Offered')));
    }

    /* A function declaration, not a const arrow, and that is the whole reason
       this comment exists. `paint()` runs on the line above `return card`,
       reaches calendar(), and calendar() calls this — all before the body of
       schedulerCard has finished evaluating. As a `const` the name would still
       be in its temporal dead zone and the entire profile would throw on
       render. `node --check` does not catch it; opening the page does. The
       same trap took bookingCard() out once already. */
    function cellKey(y, mo, n) {
      return `${String(y).padStart(4, '0')}-${String(mo + 1).padStart(2, '0')}-${String(n).padStart(2, '0')}`;
    }

    /* ── the week ───────────────────────────────────────────────────────── */

    /**
     * Seven days side by side, each column that day's open hours.
     *
     * This is the view that books a meeting between two busy people, and it is
     * the one the picker never had: the month says which days exist and the
     * day view says which hours, but "offer them Tuesday morning or Thursday
     * afternoon" needs both at once, and needs them close enough together to
     * compare.
     *
     * The seven columns are the seven days of the week, every one of them,
     * including the empty ones. Showing only the days with hours in them would
     * be denser and would misrepresent the week — a mentor free on Monday and
     * Friday would render as two adjacent columns, and a founder scanning them
     * would read that as two days in a row.
     */
    function weekPanel() {
      const start = weekStart(selectedDay);
      const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
      const open = days.reduce((n, d) => n + (byDay.get(d) ?? []).filter(s => !s.taken).length, 0);

      /* Where the founder can still go. `openDays` is sorted, so the first day
         outside this week in either direction is the whole test. */
      const prevWeek = openDays.some(d => d < start);
      const nextWeek = openDays.some(d => d > days[6]);

      const jump = (delta) => () => {
        /* Step to the next week that HAS something rather than the adjacent
           one. A mentor who publishes a fortnight ahead leaves an empty week
           in between, and making the founder press through it — with no way to
           know how many presses it will take — is how a calendar gets
           abandoned. */
        const target = delta > 0
          ? openDays.find(d => d > days[6])
          : [...openDays].reverse().find(d => d < start);
        if (!target) return;
        selectedDay = target;
        cursor = monthOf(target);
        paint();
      };

      return el('div.wk',
        el('div.wk-hd',
          el('button.cal-nav', {
            onclick: jump(-1), disabled: !prevWeek,
            'aria-label': 'Previous week with open times',
            title: prevWeek ? 'Earlier open times' : 'Nothing open before this',
          }, '‹'),
          el('span.wk-lbl', weekLabel(start)),
          el('button.cal-nav', {
            onclick: jump(1), disabled: !nextWeek,
            'aria-label': 'Next week with open times',
            title: nextWeek ? 'Later open times' : 'Nothing open after this',
          }, '›'),
          el('span.wk-count', open ? `${open} open this week` : 'Nothing open this week')),
        el('div.wk-scroll',
          el('div.wk-grid', days.map(weekColumn))));
    }

    function weekColumn(d) {
      const rows = byDay.get(d) ?? [];
      const free = rows.filter(s => !s.taken);
      const [, , dd] = d.split('-');
      /* DAY_NAMES is indexed by getUTCDay(), which is Sunday-first. The COLUMN
         ORDER is Monday-first — that is `days` in weekPanel, built by adding to
         weekStart — but the name of a given date is still looked up by its own
         weekday number. Shifting the index here as well would have printed
         every column's heading one day out. */
      const dow = DAY_NAMES[new Date(dayMs(d)).getUTCDay()];

      return el('div.wk-col', { key: d, class: selectedDay === d ? 'on' : '' },
        /* The heading is a button: pressing it selects the day and drops into
           Day view, which is the natural next move once a founder has spotted
           the day they want. */
        el('button.wk-day', {
          title: free.length
            ? `Open ${longDate(d)} — see the whole day`
            : `Nothing open on ${longDate(d)}`,
          disabled: !free.length,
          onclick: () => { selectedDay = d; setView('day'); },
        },
          el('span.wk-dow', String(dow).slice(0, 3)),
          el('span.wk-dd', Number(dd))),
        el('div.wk-slots',
          rows.length
            ? rows.map(weekSlot)
            : el('span.wk-none', '·')));
    }

    /* One hour in a week column. Time only — a seventh of the row is not enough
       for the mentor's clock beside it, so that stays on the hover title and on
       the wider views, where there is room to print it honestly. */
    function weekSlot(s) {
      const picked = picks.has(s.key);
      if (s.taken) {
        return el('span.wslot.taken', { key: s.key, title: 'Already taken' }, s.mine);
      }
      return el('button.wslot', {
        key: s.key,
        class: picked ? 'on' : '',
        'aria-pressed': picked ? 'true' : 'false',
        title: s.theirsShown ? `${s.mine} — ${s.theirsShown} for ${first}` : s.mine,
        onclick: () => togglePick(s),
      }, s.mine);
    }

    /* ── the chosen day ─────────────────────────────────────────────────── */

    /**
     * One day's hours.
     *
     * `wide` is Day view: the same rows, given the full width of the card and
     * a header that can be navigated. Beside the month calendar it is a narrow
     * column with a plain heading, which is what it has always been.
     */
    function dayPanel({ wide = false } = {}) {
      const list = (byDay.get(selectedDay) ?? []);
      const free = list.filter(s => !s.taken).length;

      const groups = PARTS.map(([name, test]) => [name, list.filter(s => test(s.localHour))])
        .filter(([, rows]) => rows.length);

      const prev = [...openDays].reverse().find(d => d < selectedDay);
      const next = openDays.find(d => d > selectedDay);

      const step = (d) => () => { selectedDay = d; cursor = monthOf(d); paint(); };

      const head = wide
        ? el('div.dayp-hd.nav',
            el('button.cal-nav', {
              onclick: prev ? step(prev) : null, disabled: !prev,
              'aria-label': 'Previous open day',
              title: prev ? shortDate(prev) : 'Nothing open before this',
            }, '‹'),
            el('b', longDate(selectedDay)),
            el('button.cal-nav', {
              onclick: next ? step(next) : null, disabled: !next,
              'aria-label': 'Next open day',
              title: next ? shortDate(next) : 'Nothing open after this',
            }, '›'),
            el('span', free ? `${free} open` : 'None open'))
        : el('div.dayp-hd', el('b', longDate(selectedDay)),
            el('span', `${free} open`));

      return el('div.dayp', { class: wide ? 'wide' : '' },
        head,
        groups.length
          ? groups.map(([name, rows]) => el('div.dayp-grp',
              el('div.dayp-part', name),
              el('div.dayp-rows', rows.map(slotRow))))
          : el('div.help', { style: { padding: '10px 0' } },
              next
                ? [`Nothing open on this day. `,
                   el('button.linkish', { onclick: step(next) },
                     `Jump to ${shortDate(next)} →`)]
                : 'Nothing open on this day.'));
    }

    /**
     * Offer an hour, or take the offer back.
     *
     * Lifted out of slotRow because the week grid needs exactly this and must
     * not have its own copy: two implementations of "at most N" is how one of
     * them ends up letting a founder offer four times to a mentor whose limit
     * is three. One rule, both views.
     */
    function togglePick(s) {
      if (picks.has(s.key)) picks.delete(s.key);
      else if (picks.size >= maxPicks) {
        return toast(`Offer at most ${maxPicks} time${maxPicks > 1 ? 's' : ''} — remove one first`);
      } else picks.add(s.key);
      updateBar();
      paint();
    }

    function slotRow(s) {
      const picked = picks.has(s.key);
      if (s.taken) {
        return el('div.slotr.taken',
          el('span.slotr-t', s.mine),
          el('span.slotr-th', s.theirsShown ? `${s.theirsShown} for ${first}` : ''),
          el('span.slotr-x', 'Taken'));
      }
      return el('button.slotr', {
        class: picked ? 'on' : '',
        'aria-pressed': picked ? 'true' : 'false',
        onclick: () => togglePick(s),
      },
        el('span.slotr-t', s.mine),
        el('span.slotr-th', s.theirsShown ? `${s.theirsShown} for ${first}` : ''),
        el('span.slotr-x', picked ? '✓ Offered' : 'Offer'));
    }

    /* ── what has been offered so far ───────────────────────────────────── */
    function pickSummary() {
      if (!picks.size) {
        return el('div.picksum.empty',
          `Nothing offered yet — choose up to ${maxPicks} time${maxPicks > 1 ? 's' : ''} above.`);
      }
      const chosen = slots.filter(s => picks.has(s.key));
      return el('div.picksum',
        el('span.picksum-l', `Offering ${chosen.length} of ${maxPicks}`),
        el('div.picksum-list', chosen.map(s => el('button.picksum-chip', {
          title: 'Remove this time',
          onclick: () => { picks.delete(s.key); updateBar(); paint(); },
        },
          `${new Date(`${s.localDate}T00:00:00Z`)
            .toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })} · ${s.mine}`,
          el('span.picksum-x', '×')))));
    }
  }

  function bookingCard() {
    const mins = m.sessionMins ?? 45;
    const paid = m.priceMode === 'paid' && Number(m.sessionPriceInr) > 0;
    const first = m.name.split(' ')[0];
    const openHours = hasOpenHours();

    /* One button, two errands. Which one it runs is the option selected
       above it, and the label says which — a founder who picked Instant and
       then reads "Request meeting" has been given no way to tell that the
       button will open a room rather than a calendar. */
    const instantKind = meetKind === 'instant';
    /* The scheduled path with nothing to schedule. The button used to sit
       disabled for ever under "Select at least one time above" — an
       instruction pointing at a card that has just said there is nothing to
       select. The errand that does work is the message, so that is what the
       button becomes. */
    askForTime = !instantKind && !openHours;
    requestBtn = el('button.btn.p', {
      onclick: () => (askForTime
        ? navigate(`/messages/${m.id}`)
        : instantKind ? startInstant() : reviewAndBook()),
    }, askForTime
      ? `Ask ${first} for a time`
      : instantKind
        ? (paid ? 'Request & pay now' : 'Request instant meeting')
        : (paid ? 'Request & pay' : 'Request meeting'));
    bar = el('div', { style: { flex: 1, fontSize: '12px', color: 'var(--muted)' } });

    /* The fee breakdown, filled in by loadQuote once the server answers.
       Declared HERE, inside the only function that uses it, and before the
       first line that references it. It was a `const` further down the module
       — which reads fine and is a ReferenceError: bookingCard() is called
       near the top of mentorView, long before that declaration is reached, so
       the name was still in its temporal dead zone and the whole profile
       threw on render. `node --check` does not catch that; running the page
       does. */
    const breakdown = el('div', { style: { marginTop: '10px' } });

    /* The price headline. Filled from the gateway's own quote — see
       loadQuote() — rather than computed here, because the total a founder
       pays includes a platform fee and the browser is not allowed to work out
       what anybody is owed. Until it arrives this says the mentor's own rate,
       which is true and is never the larger number. */
    const priceBig = el('span', { style: { fontSize: '31px', fontWeight: 800, letterSpacing: '-1.2px' } },
      paid ? `₹${Number(m.sessionPriceInr).toLocaleString('en-IN')}` : 'Free');
    const priceNote = el('div.help',
      paid
        ? 'Loading the full price…'
        : 'Pick a time and send the request. Nothing to pay, nothing to set up.');

    /* ── the three ways to meet ──────────────────────────────────────────
       Every option this mentor offers, in one list, with its real price on
       it — and the ones they do not offer drawn OFF with the reason rather
       than left out. A founder who cannot see why an option is missing
       concludes the product is broken; one who reads "this mentor charges
       for their time" has learned something true in the same glance.

       There is no "Free meeting" row any more, and that is the point. A
       mentor may still set their sessions free — that is their decision and
       it still works — but it was never the FOUNDER's decision, and this list
       used to present it as one: two scheduled rows, Paid and Free, exactly
       one of them ever live and the other drawn off with an explanation of
       why the founder could not have the thing they had just been shown.

       A founder does not request a free meeting. They request a meeting, and
       what it costs is whatever the mentor charges — which is printed on the
       row. One scheduled row says that; two said "here is an option you may
       not have", which is a worse sentence however politely it is worded. */
    const typePrice = { paid: null, instant: null };   // filled by loadQuote

    function typeRow({ kind, key, name, price, note, live, on, off, reason }) {
      if (off) {
        return el('div.mtype.off', { title: reason },
          el('span.mtype-dot'),
          el('div.mtype-main',
            el('div.mtype-top',
              el('span.mtype-name', name),
              el('span.mtype-price', '—')),
            el('div.mtype-note', reason)));
      }
      const priceEl = el('span.mtype-price', price);
      if (key) typePrice[key] = priceEl;
      return el('button.mtype' + (on ? '.on' : ''), {
        type: 'button',
        'aria-pressed': on ? 'true' : 'false',
        onclick: () => { if (meetKind !== kind) { meetKind = kind; render(); } },
      },
        el('span.mtype-dot'),
        el('div.mtype-main',
          el('div.mtype-top',
            el('span.mtype-name', name),
            priceEl),
          el('div.mtype-note', note),
          live
            ? el('div.mtype-live', el('span.livedot'),
                /* Two different true sentences, and which one it is matters.

                   "At their desk" is presence: the mentor's console is open,
                   so a ring will land. Deliberately not counted down — the
                   window behind it renews itself while the tab is open, so
                   "4 min left" would be a deadline that does not exist.

                   The booked-slot sentence is not about presence at all. It
                   is the hour these two arranged, and it says so, because a
                   founder who reads "they are at their desk" during their own
                   booked session learns nothing they did not already know —
                   whereas "this is your session, ring them" is an instruction.
                   See instantReady / inBookedSlot(). */
                inBookedSlot()
                  ? 'This is your booked session — ring them to start it'
                  : `${m.name.split(' ')[0]} is at their desk — this rings on their screen`)
            : null));
    }

    const typeChooser = el('div.mtypes',
      typeRow({
        /* `key` stays 'paid' so loadQuote() still finds this price element to
           overwrite with the server's total. It names the row's part in the
           quote, not a claim about what the session costs. */
        kind: 'scheduled', key: 'paid', name: 'Scheduled meeting',
        price: paid ? `₹${Number(m.sessionPriceInr).toLocaleString('en-IN')}` : 'Free',
        note: openHours
          ? `Choose an hour on the calendar · ${mins} min on video. `
            + (paid
              ? 'You pay when you send the request, and it stays a request until they accept it.'
              : 'Nothing to pay — it stays a request until they accept it.')
          : `${mins} min on video. ${first} has no open hours right now — ask them for one `
            + 'and they can open it for you.',
        /* Never drawn off. It is the scheduled path, it always exists, and
           whether it costs anything is the mentor's business and is on the
           row. */
        on: meetKind === 'scheduled',
      }),
      typeRow({
        kind: 'instant', key: 'instant', name: 'Instant meeting',
        price: paid ? `₹${Number(m.sessionPriceInr).toLocaleString('en-IN')}` : 'Free',
        note: inBookedSlot()
          /* Inside a booked slot the price sentence would be a lie: this
             session has already been paid for, and the instant path is being
             opened as a way INTO it rather than as a second purchase. */
          ? 'Your booked time is now. Ask them to start it — they confirm, open the room, '
            + 'and you join. Nothing further to pay.'
          : paid
            ? 'Right now, no calendar. You pay to ask and choose how long they have to confirm; '
              + 'they then start the meeting and you join. No confirmation, or no start, refunds you in full.'
            : 'Right now, no calendar. You choose how long they have to confirm; they then start '
              + 'the meeting and you join.',
        live: true,
        on: meetKind === 'instant',
        off: !availableNow() || (instantReady ? instantReady.reason === 'unpaid' : !paid),
        /* Why they cannot be rung, said as a fact about the world rather than
           about a setting. "Not marked available" described a checkbox the
           founder cannot see and made the product sound like it was withholding
           something; the truth is simpler and more useful — nobody is at the
           other end, so a ring would run its three minutes against an empty
           room. Booking is the thing that works when somebody is away, so that
           is what the sentence points at. */
        reason: (instantReady ? instantReady.reason === 'unpaid' : !paid)
          /* Paid founders only (Sept 2026). The gateway refuses the ring too;
             this says why before anybody clicks. */
          ? (paid
            ? 'Instant meetings are for paid sessions only. Book and pay for a session with '
              + `${first} to unlock instant meetings with them.`
            : `Instant meetings are for paid sessions only, and ${first}'s sessions are free. `
              + 'Choose an hour on the calendar instead.')
          : `${first} is not at their desk right now, so there is nothing to ring. `
          + (openHours
            ? 'Choose an hour on the calendar and send a request — or check back: this turns on '
              + 'by itself whenever they have their console open.'
            : 'Ask them for a time — or check back: this turns on by itself whenever they have '
              + 'their console open.'),
      }),
    );

    /* ── the thing a founder must not get wrong ──────────────────────────
       Paying is not booking. Said here, on the option, before anything is
       clicked — the payment sheet says it again and so does the confirmation,
       because a founder who assumes they are booked and clears their morning
       for a meeting the mentor never accepted has lost an hour and a good
       deal of trust. Three times is not too many for the one sentence that
       carries the whole flow. */
    const gate = meetKind === 'instant'
      /* The scheduled sentence ("accepts your time or offers another one")
         is not how an instant request works. */
      ? el('div.mtype-gate',
          el('b', 'Sending is not starting. '),
          `${m.name.split(' ')[0]} confirms first, then starts the meeting — your Join button appears `
          + 'only once they have.')
      : paid
      ? el('div.mtype-gate',
          el('b', 'Paying sends the request — it does not book the meeting. '),
          `${m.name.split(' ')[0]} accepts your time or offers another one, and only then is it `
          + 'confirmed. If they decline, or you cannot make the time they suggest, you are '
          + 'refunded in full.')
      : el('div.mtype-gate',
          el('b', 'Sending is not booking. '),
          `${m.name.split(' ')[0]} accepts your time or offers another one, and only then is it confirmed.`);

    /* ── asking for a session right now ──────────────────────────────────
       Only on the instant option, and only while it can be used.

       There is nothing to choose here. This used to ask the founder how long
       the mentor should have to confirm, which is a question about somebody
       else's next ten minutes and therefore the wrong person to ask. The
       mentor answers it now, with how soon they can be in the room, and all
       this has to do is say so — so that a founder who presses the button
       knows what the waiting is going to look like before they wait. */
    const who = m.name.split(' ')[0];
    const instantAsk = meetKind === 'instant' && availableNow()
      ? el('div.cwin', { role: 'group', 'aria-label': `Ask ${who} to meet now` },
          el('div.cwin-label', `Ask ${who} to meet right now`),
          el('div.cwin-help',
            `${who} has 2 minutes to answer, and their answer says how soon they can start — `
            + '2, 5 or 10 minutes. You get a Join button the moment they open the room. '
            + (inBookedSlot() || !paid
              ? 'If they don’t answer, or don’t start in time, the request simply closes.'
              : 'If they don’t answer, or don’t start in time, you are refunded in full.')),
          /* The goal, here as well as under the calendar: a mentor who is at
             their desk but has published no hours has no calendar card, and
             the request needs a line saying what it is about. */
          el('label.f', { style: { marginTop: '10px' } }, 'What do you want to cover?'),
          el('textarea.inp.cwin-goal', {
            value: goal,
            rows: 2,
            placeholder: 'One or two lines — they read this before they confirm.',
            oninput: (e) => { goal = e.target.value; updateBar(); },
          }))
      : null;

    const instantRow = el('div', { style: { marginTop: '4px' } },
      typeChooser,
      instantAsk,
      gate,
      el('div.divider', { style: { margin: '13px 0' } }));

    const card = el('div#booking-card.card',
      el('div.pad',
        el('div.row',
          el('span.tier', { style: { background: m.tier.color } }, `${m.tier.tier} · ${m.band}`),
          m.bumped ? el('span.tag.g', '+1 tier · revenue') : null),
        el('div.row', { style: { marginTop: '11px', alignItems: 'baseline' } },
          priceBig,
          el('span', { style: { fontSize: '12.5px', color: 'var(--muted)', fontWeight: 700 } },
            `${mins} min video`)),
        priceNote,
        breakdown,
        /* The mentor's own listed range, in the currency they quote in — a
           different fact from the price above, and said as such. The number
           above is what this booking costs; this is the band they usually
           work in, which is what tells a founder whether the quote is a
           discount, a standard rate, or a mistake. Omitted entirely when the
           mentor has not listed one: an empty range is not a range. */
        priceRange(m)
          ? el('div.pricerange', { style: { marginTop: '10px' } },
              el('span.pr-label', 'Usually charges'),
              el('span.pr-value', priceRange(m)),
              el('span.pr-per', `per ${mins} min`),
              (m.currency && m.currency !== 'INR')
                ? el('div.help', { style: { marginTop: '5px', width: '100%' } },
                    `Listed in ${m.currency}. This booking is charged in rupees, at the price shown above.`)
                : null)
          : null,
        el('div.divider', { style: { margin: '13px 0' } }),
        instantRow,
        el('div', { style: { fontSize: '12.5px', display: 'flex', flexDirection: 'column', gap: '7px' } },
          INCLUDED(mins).map(([name, x]) =>
            el('div.row', { style: { gap: '8px', alignItems: 'flex-start' } },
              icon(name, 15), el('span', { style: { color: 'var(--ink2)' } }, x))))),
      el('div.buybar', bar, requestBtn));

    if (paid) loadQuote(priceBig, priceNote, breakdown, typePrice);
    updateBar();
    return card;
  }

  /* Is the mentor's own availability window still open? Read at render time
     rather than trusted from when the record was written — the whole point of
     storing it as an expiry is that it stops being true on its own.

     A function declaration, not a const arrow: everything in this module is
     called from the render at the top of mentorView, so anything it reaches
     for has to be hoisted. The same reason startInstant and loadQuote
     below are both `function` too. */
  function availableNow() {
    if (instantReady) return Boolean(instantReady.ready);
    return (m.availableUntil ?? 0) > Date.now();
  }

  /* Are we inside an hour these two agreed on? Only ever true because the
     server said so — there is no client-side version of this fact. */
  function inBookedSlot() { return instantReady?.reason === 'booked_slot'; }

  /**
   * Ask the gateway what this session actually costs.
   *
   * The mentor's price is on the record here, but the platform fee and the
   * total are not, and must not be: the split is computed server-side and
   * nothing in a browser is allowed to decide what a mentor is owed. This
   * shows the founder the same three numbers the payment sheet will, before
   * they commit to anything — a price that grows at the checkout is the one
   * thing a marketplace must never do.
   */
  async function loadQuote(bigEl, noteEl, breakdown, typePrice = {}) {
    try {
      const res = await fetch(`/api/expert/quote?mentorId=${encodeURIComponent(m.id)}&mins=${m.sessionMins ?? 45}`,
        { cache: 'no-store', credentials: 'same-origin' });
      if (!res.ok) throw new Error(`gateway answered ${res.status}`);
      const { quote } = await res.json();
      if (!quote?.isPaid) return;

      bigEl.textContent = quote.display.total;
      /* The server already worded this for the model in force — see
         `display.note` in gateway/money/experts.js. This line used to assert
         the additive model in a string, which is wrong on a deployment where
         the fee comes out of the mentor's price, and it sat directly under
         the number it was describing. */
      noteEl.textContent = `Total you pay, in rupees. ${quote.display?.note || ''}`.trim();

      /* The option rows carry the mentor's own rate until the server answers,
         because that is the one number this browser is allowed to know. It is
         never the larger of the two, so nobody is ever shown a price that
         then grows — but it is not what they pay either, so it is corrected
         the moment the real total arrives. */
      for (const key of ['paid', 'instant']) {
        if (typePrice[key]) typePrice[key].textContent = quote.display.total;
      }

      const row = (label, value, strong) => el('div.row', {
        style: { justifyContent: 'space-between', gap: '12px', fontSize: '12.5px',
                 marginTop: strong ? '6px' : '3px' },
      },
        el('span', { style: { color: strong ? 'var(--ink)' : 'var(--muted)', fontWeight: strong ? 700 : 400 } }, label),
        el('span', { style: { fontWeight: strong ? 800 : 600, color: 'var(--ink)' } }, value));

      /* The rows come from the gateway, already worded for the fee model in
         force — see `quote.lines` in gateway/money/experts.js. Composing them
         here would mean this file deciding whether the platform fee is part
         of the price or on top of it, and the two answers differ by 20%. */
      mount(breakdown, ...(Array.isArray(quote.lines) && quote.lines.length
        ? quote.lines.map((l) => row(l.label, l.value, Boolean(l.total)))
        : [
          row('Expert fee', quote.display.expertFee),
          row(`Platform service fee (${quote.platformFeePct}%)`, quote.display.platformFee),
          row('Total', quote.display.total, true),
        ]));
    } catch {
      /* The card still works without it: the headline stays on the mentor's
         own rate and the payment sheet will state the total before anybody
         pays. A failed quote must not take the profile down with it. */
      noteEl.textContent = 'Paid session. The full price is shown before you pay.';
    }
  }

  /* The ask, the payment, the clock and the card all live in call.js, because
     the "at their desk now" row on Browse starts the same conversation and
     used to start it a completely different way — see the head of that file. */
  const startInstant = () => { closeBookSheet(); return ringMentor(m, { goal }); };

  function updateBar() {
    if (!bar) return;
    /* An instant meeting has no slots to select, and telling somebody who
       asked for one to "select at least one time above" is the product
       arguing with the choice it just offered them. It needs a goal and
       nothing else. */
    if (meetKind === 'instant') {
      bar.textContent = goal.trim()
        ? `${m.name.split(' ')[0]} has 2 min to answer, and says when they can start`
        : 'Say what you want to cover';
      bar.style.color = goal.trim() ? 'var(--ink)' : 'var(--muted)';
      requestBtn.disabled = !goal.trim();
      return;
    }
    /* No calendar to point at — see askForTime in bookingCard. The button is
       a message, and a message needs nothing selected. */
    if (askForTime) {
      bar.textContent = `${m.name.split(' ')[0]} has no open hours yet`;
      bar.style.color = 'var(--muted)';
      requestBtn.disabled = false;
      return;
    }
    bar.textContent = picks.size
      ? `${picks.size} time option${picks.size > 1 ? 's' : ''} selected`
      : 'Select at least one time on the calendar';
    bar.style.color = picks.size ? 'var(--ink)' : 'var(--muted)';
    requestBtn.disabled = !picks.size || !goal.trim();
  }

  /* The times currently selected, in the order the founder picked them and in
     the shape the server takes. Read from `picks` rather than kept in step
     with it — one source, so the sheet below and the request cannot disagree
     about what was chosen. */
  const chosenOptions = () => [...picks].map(k => {
    const [date, h] = k.split('|');
    return { date, utcHour: Number(h) };
  });

  /**
   * Review before sending.
   *
   * Pressing "Request meeting" used to BE the request: one click on a sticky
   * bar, and the next thing a founder saw was a different page. Everything
   * that click commits to — which hours a stranger is being asked to hold, in
   * two time zones, on what topic, at what price — was scattered across three
   * cards, and nothing gathered it up at the moment it stopped being editable.
   *
   * This gathers it. Nothing here is new information; it is the same facts,
   * assembled where the decision is. The sheet is a read-only summary with two
   * buttons, and Cancel returns to the page with every selection intact —
   * backing out has to be free or the review is just a speed bump.
   *
   * `book()` is unchanged below and is still the only thing that talks to the
   * server, so the payment retry and the 409 handling are untouched.
   */
  function reviewAndBook() {
    /* Read before the confirm modal replaces the sheet, and used by Back. */
    const wasSheet = sheetOpen;
    sheetOpen = false;
    const options = chosenOptions();
    if (!options.length || !goal.trim()) return;

    const mins = m.sessionMins ?? 45;
    const paid = m.priceMode === 'paid' && Number(m.sessionPriceInr) > 0;
    const first = m.name.split(' ')[0];

    const confirm = el('button.btn.p', { onclick: () => { closeModal(); book(); } },
      paid ? 'Confirm & pay' : 'Send request');

    openModal(el('div',
      el('h2', `Send this to ${first}?`),
      el('p.help', { style: { marginBottom: '14px' } },
        `${first} picks one of these times and confirms it. Until they do, nothing `
        + 'is booked and the hours stay held for you.'),

      /* Who. The face, so a founder who opened three profiles in three tabs
         cannot send this to the wrong one. */
      el('div.rvw-who',
        portrait(m, { size: 44 }),
        el('div', { style: { flex: 1, minWidth: 0 } },
          el('div.rvw-name', m.name),
          el('div.help', `${m.occupation} · ${m.company}`))),

      /* When. Both zones on every row: the founder is choosing hours in
         somebody else's day, and "4:00 PM" alone has never been enough to
         know whether that is a reasonable thing to ask. */
      el('div.rvw-block',
        el('div.rvw-lbl', options.length > 1
          ? `${options.length} times offered — they confirm one`
          : 'Time offered'),
        options.map(o => {
          const mine = atOffset(o.utcHour, account.tzOff ?? 5.5);
          const theirs = atOffset(o.utcHour, m.tzOff ?? 0);
          return el('div.rvw-slot',
            el('span.rvw-day', dateLabel(o.date)),
            el('span.rvw-time', `${mine.t}${mine.day ? (mine.day > 0 ? ' +1' : ' −1') : ''}`),
            el('span.rvw-their', `${theirs.t} for ${first}`));
        })),

      el('div.rvw-block',
        el('div.rvw-lbl', 'Topic'),
        el('div.rvw-val', topic)),

      /* What they will have read before the call. Shown in full rather than
         truncated — this is the last chance to notice it is a placeholder. */
      el('div.rvw-block',
        el('div.rvw-lbl', 'What you want out of it'),
        el('div.rvw-goal', goal.trim())),

      el('div.rvw-block',
        el('div.rvw-lbl', 'Session'),
        el('div.rvw-val', `${mins} minutes on video · `,
          el('b', paid
            ? `₹${Number(m.sessionPriceInr).toLocaleString('en-IN')} + platform fee`
            : 'Free'))),

      el('p.help', { style: { marginTop: '12px' } },
        paid
          ? 'You pay now and are refunded in full if they decline, cancel or do not answer.'
          : 'Nothing to pay. You can cancel any time before it starts.'),

      /* Back, not Cancel: nothing has been sent, and what it returns to is
         the sheet with the same times still picked. openModal() mounts into
         #modal-root, which is where the sheet already was — so this confirm
         step REPLACED it, and a plain closeModal() here used to drop the
         founder back on the profile having silently thrown away the booking
         they were three clicks into. */
      el('div.row', { style: { marginTop: '16px', justifyContent: 'flex-end' } },
        el('button.btn', { onclick: () => { closeModal(); if (wasSheet) openBookSheet(); } }, 'Back'),
        confirm)));
  }

  async function book() {
    /* The label to put back on failure. Read before it is overwritten rather
       than hardcoded to 'Request meeting', which is what it said before —
       so a paid mentor's button silently lost its "& pay" the first time
       anything went wrong, and the founder's second attempt looked free. */
    const restore = requestBtn.textContent;
    requestBtn.disabled = true;
    requestBtn.textContent = 'Requesting…';
    const options = chosenOptions();
    try {
      /* A paid mentor's booking is refused by the gateway's meter before it
         ever reaches this app's own server. `withPayment` shows the sheet,
         and on success sends exactly this request again — the second one
         finds the paid ticket and goes through. */
      const out = await withPayment(() => api.book({ mentorId: m.id, topic, goal, options }));
      if (out?.cancelled) {
        toast('Nothing was charged, and no request was sent.');
        requestBtn.disabled = false;
        requestBtn.textContent = restore;
        return;
      }
      await refresh();
      toast(m.priceMode === 'paid'
        ? `Request sent to ${m.name} — paid, and waiting on them to accept`
        : `Request sent to ${m.name}`);
      sheetOpen = false;
      sheetBody = null;
      navigate('/requests');
    } catch (err) {
      /* `detail` first. An error body carries a machine token in `error` and
         the sentence for a person in `detail`, and showing the token — which
         is what this did — put "slot_taken" in front of a founder. */
      toast(err.detail || err.message);
      requestBtn.disabled = false;
      requestBtn.textContent = restore;
    }
  }

  function verificationCard() {
    const rows = [['Government ID', m.idVerified], ['LinkedIn profile', m.linkedinVerified],
                  ['Company & role', m.companyVerified], ['Company revenue', m.revenueVerified]];
    const ROW_ICON = { 'Government ID': 'check', 'LinkedIn profile': 'linkedin',
                       'Company & role': 'briefcase', 'Company revenue': 'bars' };
    return psec('shield', 'Verification', 'trustcard',
      el('div.mp-ver', rows.map(([label, ok]) => el('div.mp-verrow',
        el('span.mp-verico', icon(ROW_ICON[label], 18)),
        el('span.grow', label),
        el('span', { class: `mp-pill ${ok ? 'ok' : ''}` }, ok ? 'Verified' : 'Pending')))),
      /* Reliability is a record, and a mentor with no sessions has none —
         "100% on time" and "~0h reply" for somebody who has never met anyone
         are numbers with nothing behind them. */
      el('div.trust.trust4',
        el('div.tbox', el('div.n', Number(m.sessions) > 0 ? `${m.onTime}%` : '—'), el('div.l', 'ON TIME')),
        el('div.tbox', el('div.n', m.cancels12mo), el('div.l', 'CANCELS/12MO')),
        el('div.tbox', el('div.n', Number(m.replyHrs) > 0 ? `~${m.replyHrs}h` : '—'), el('div.l', 'REPLY TIME')),
        el('div.tbox', el('div.n', m.references ?? 0), el('div.l', 'REFERENCES'))),
      Number(m.sessions) > 0 ? null
        : el('div.help', { style: { marginTop: '8px' } },
          'No sessions yet — these fill in after their first meetings.'));
  }

  /* ── confidentiality & safety ─────────────────────────────────────────
     What protects the founder's idea with THIS mentor, said on the page where
     they decide whether to share it. Everything here is enforced by the
     gateway (gateway/security.js); the card only reports it. */
  function safetyCard() {
    const first = m.name.split(' ')[0];
    const nda = trust?.nda;
    const when = nda?.signedAt
      ? new Date(nda.signedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
      : '';
    const status = !trust
      ? el('div.safe-status', el('span.safe-dot'), 'Checking the agreement…')
      : nda?.signed
        ? el('div.safe-status.ok', el('span.mp-lock', icon('lock', 18)),
          el('span', el('b', `${first} signed the ${nda.title || 'Mentor NDA'}`),
            ` on ${when} (version ${nda.version}).`))
        : el('div.safe-status.wait', el('span.safe-dot'),
          el('span', el('b', `${first} has not signed the NDA yet.`),
            ' They cannot read anything you send until they do.'));
    return psec('shield', 'Confidentiality & safety', 'safecard',
      status,
      el('ul.safe-list.mp-checks',
        (trust?.protections ?? [
          'They cannot read your brief, idea, files or meeting room until they confirm the NDA for you.',
          'Your email address is shown to them only after a meeting is confirmed.',
          'Every confirmation and every opening is recorded.',
        ]).map(t => el('li', el('span.mp-ck', icon('check', 11)), el('span', t)))),
      el('div.row.wrap', { style: { gap: '8px', marginTop: '12px' } },
        el('button.btn.sm', { type: 'button', onclick: openActivity }, 'Privacy & activity'),
        el('button.btn.sm.dg', { type: 'button', onclick: openReport }, 'Report misuse')));
  }

  function openReport() {
    const first = m.name.split(' ')[0];
    const cats = trust?.reportCategories ?? [
      { id: 'idea_theft', label: 'Idea theft or copying' },
      { id: 'nda_breach', label: 'Shared my information / NDA breach' },
      { id: 'off_platform', label: 'Asked to pay or meet off the platform' },
      { id: 'harassment', label: 'Harassment or abusive behaviour' },
      { id: 'fake_profile', label: 'Fake or misleading profile' },
      { id: 'other', label: 'Something else' },
    ];
    let category = '';
    let details = '';
    const err = el('div.help', { style: { color: 'var(--danger)', minHeight: '16px' } });
    const send = el('button.btn.p', { type: 'button', disabled: true, onclick: submit }, 'Send report');
    const sync = () => { send.disabled = !category || details.trim().length < 10; };

    async function submit() {
      send.disabled = true;
      send.textContent = 'Sending…';
      err.textContent = '';
      try {
        const r = await fetch('/api/security/reports', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ against: { role: 'mentor', id: m.id }, category, details }),
        });
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.detail || d.error || `the server answered ${r.status}`);
        closeModal();
        toast(d.detail || 'Report sent — an administrator will review it.');
      } catch (e) {
        err.textContent = e.message;
        send.textContent = 'Send report';
        sync();
      }
    }

    openModal(el('div',
      el('h2', `Report ${first}`),
      el('p.help', { style: { marginBottom: '12px' } },
        'Only ValWithProof administrators see this. It is not shared with the mentor. '
        + 'If an administrator finds a breach they can suspend the mentor and refund your sessions, '
        + 'and you will be told what happened.'),
      el('label.f', { for: 'rep-cat' }, 'What happened'),
      el('select#rep-cat.inp', { onchange: e => { category = e.target.value; sync(); } },
        el('option', { value: '' }, 'Choose one…'),
        cats.map(c => el('option', { value: c.id }, c.label))),
      el('label.f', { for: 'rep-det', style: { marginTop: '12px' } }, 'Details'),
      el('textarea#rep-det.inp', {
        rows: 5, maxLength: 2000,
        placeholder: 'What was said or done, and when. Mention the meeting or message if there was one.',
        oninput: e => { details = e.target.value; sync(); },
      }),
      err,
      el('div.row', { style: { marginTop: '12px', justifyContent: 'flex-end', gap: '8px' } },
        el('button.btn', { type: 'button', onclick: closeModal }, 'Cancel'),
        send)));
  }

  async function openActivity() {
    const body = el('div.act-list', el('p.help', 'Loading…'));
    openModal(el('div',
      el('h2', 'Privacy & activity'),
      el('p.help', { style: { marginBottom: '10px' } },
        'Every time a mentor confirms the NDA for one of your ideas or meetings, opens it, or joins it, '
        + 'it is written here. The record is append-only and checked for tampering.'),
      body,
      el('div.row', { style: { marginTop: '14px', justifyContent: 'flex-end' } },
        el('button.btn', { type: 'button', onclick: closeModal }, 'Close'))));
    try {
      const r = await fetch('/api/security/activity?limit=60', { cache: 'no-store', credentials: 'same-origin' });
      if (!r.ok) throw new Error(`the server answered ${r.status}`);
      const { activity = [] } = await r.json();
      if (!activity.length) {
        return mount(body, el('p.help', 'Nothing yet. When a mentor reads one of your ideas or opens a meeting with you, it appears here.'));
      }
      mount(body, activity.map(e => el('div.act-row',
        el('span.act-when', new Date(e.at).toLocaleString('en-IN',
          { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })),
        el('span.act-what',
          el('b', e.actor?.name || (e.actor?.role === 'guest' ? 'Someone with the link' : 'Someone')),
          ` ${ACTIVITY_WORDS[e.action] ?? e.action.replace(/[._]/g, ' ')}`,
          e.target?.label ? el('span.act-target', ` · ${e.target.label}`) : null))));
    } catch (e) {
      mount(body, el('p.help', `Could not load your activity — ${e.message}`));
    }
  }

  function contactCard() {
    /* The first two rows are somewhere a founder can GO, and until now they
       were somewhere a founder could only read. A LinkedIn profile is the
       single strongest thing on this page for deciding whether a stranger is
       who they say they are — the product asked the mentor for it, verified
       it, printed a "LinkedIn verified" tick against it, and then rendered the
       URL as flat text you had to select and paste. Every other row here is a
       fact; these two are a destination.

       `linkOrText` decides which it is. A value that does not parse as an
       http(s) URL — and mentors do type things like "aqswdefrtyui;" into that
       field — prints as text rather than becoming an anchor that goes nowhere.
       See format.js for what it refuses and why. */
    /* Layout from Abhishek's sample (2 Oct 2026): a header with a
       "Verified profile" pill, one bordered row per fact with a coloured icon
       tile and a copy button, and an info note at the foot. The copy button
       copies the link itself for LinkedIn and Website, the text otherwise. */
    const verified = Boolean(m.idVerified || m.linkedinVerified || m.companyVerified);
    const valueOf = (node) => node?.href || node?.textContent?.replace(/\s*↗\s*$/, '').trim() || '';
    const rows = [
      ['LinkedIn', 'li', linkOrText(m.linkedin, { fallback: 'Not provided' }), Boolean(m.linkedin)],
      ['Website', 'web', linkOrText(m.website, { fallback: '—' }), Boolean(m.website)],
      ['Company', 'co', el('span', m.company || '—'), Boolean(m.company)],
      ['Experience band', 'xp', el('span', m.band || '—'), Boolean(m.band)],
      ['Time zone', 'tz', el('span', m.tz || '—'), Boolean(m.tz)],
      ['Languages', 'lang', el('span', (m.langs ?? []).join(', ') || '—'), Boolean(m.langs?.length)],
    ];
    const tile = (kind) => kind === 'li'
      ? liLogo(26)
      : icon({ web: 'globe', co: 'building', xp: 'briefcase', tz: 'clock', lang: 'languages' }[kind], 22);
    const copyBtn = (label, node, has) => has
      ? el('button.cp-copy', {
          type: 'button', title: `Copy ${label.toLowerCase()}`, 'aria-label': `Copy ${label.toLowerCase()}`,
          onclick: async () => {
            try { await navigator.clipboard.writeText(valueOf(node)); toast(`${label} copied`); }
            catch { toast('Could not copy — select it instead'); }
          },
        }, icon('copy', 18))
      : el('span.cp-copy.off', { 'aria-hidden': 'true' });
    return el('div.card.pad.contactcard.cp-card',
      el('div.cp-head',
        el('span.cp-head-ic', icon('user', 26)),
        el('div.grow',
          el('h2', 'Contact & profile'),
          el('div.cp-sub', 'Key information about the mentor')),
        verified ? el('span.cp-verified', el('span.cp-vdot'), 'Verified profile') : null),
      el('div.cp-rows', rows.map(([label, kind, node, has]) => el('div.cp-row',
        el(`span.cp-ic.${kind}`, tile(kind)),
        el('span.cp-k', label),
        el('span.cp-v', node),
        copyBtn(label, node, has)))),
      el('div.cp-note', el('span.cp-note-ic', icon('info', 20)),
        'Email and phone are shared once a meeting is confirmed.'));
  }
}

/* How an access-record line reads to the founder it is about. */
const ACTIVITY_WORDS = {
  'nda.confirmed': 'confirmed the NDA for',
  'idea.read': 'read your idea',
  'meeting.opened': 'opened the meeting room',
  'meeting.joined': 'joined the call',
  'meeting.file_shared': 'shared a file in',
  'meeting.file_opened': 'opened a file in',
  'booking.confirm': 'accepted your request',
  'booking.reschedule': 'proposed another time',
  'booking.decline': 'declined your request',
  'booking.complete': 'marked the session complete',
  'report.filed': 'filed a report',
  'report.updated': 'updated a report',
};

const heroTag = (name, text, kind = 'n') => el(`span.mp-badge.${kind}`, icon(name, 14), text);

/* The LinkedIn logo itself — the blue rounded square with a white "in" —
   rather than a line icon, so the button reads as LinkedIn at a glance. */
function liLogo(size = 20) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.classList.add('mp-li-logo');
  svg.innerHTML = '<rect width="24" height="24" rx="4" fill="#0A66C2"/>'
    + '<path fill="#fff" d="M7.1 9.6h2.6V18H7.1zM8.4 5.6a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zM11.3 9.6h2.5v1.15h.04c.35-.66 1.2-1.36 2.47-1.36 2.64 0 3.13 1.74 3.13 4V18h-2.6v-4.1c0-.98-.02-2.24-1.36-2.24-1.37 0-1.58 1.07-1.58 2.17V18h-2.6z"/>';
  return svg;
}

/* One profile section: icon disc on the left, title and body on the right —
   the sample's card shape (2 Oct 2026). */
function psec(name, title, extra, ...body) {
  return el(`div.card.pad.psec${extra ? '.' + extra : ''}`,
    el('span.psec-ic', icon(name, 20)),
    el('div.psec-body', el('h2', title), ...body));
}
const kv = (big, small) => el('div', el('b', big), el('span', small));
