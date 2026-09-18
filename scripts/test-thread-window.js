#!/usr/bin/env node
/* ─────────────────────────────────────────────────────────────────────────
   When a founder–mentor conversation closes.

   The rule is in gateway/thread-window.js and three surfaces read it: the
   Meet link coming off a booking, the instant path closing for a pair, and
   the conversation between them going read-only 45 minutes after the last
   booked session. This exercises the rule directly — no gateway to boot,
   because the rule is a pure function of the bookings and the clock, which
   is most of why it was pulled out of server.js.

   Run:  node scripts/test-thread-window.js
   ───────────────────────────────────────────────────────────────────────── */

import { SLOT_GRACE_MS, pairClosure, slotEndMs, slotStartMs } from '../gateway/thread-window.js';

const results = [];
const check = (name, passed, extra = '') => results.push([Boolean(passed), name, extra]);

const MIN = 60_000;
const NOW = Date.parse('2026-09-18T12:00:00Z');
const mins45 = () => 45;

/** A booking `offsetMinutes` from NOW, i.e. its slot STARTS then. */
function at(offsetMinutes, status = 'confirmed') {
  const start = NOW + offsetMinutes * MIN;
  const d = new Date(start);
  return {
    id: `b_${offsetMinutes}`,
    mentorId: 'm1',
    status,
    date: d.toISOString().slice(0, 10),
    utcHour: d.getUTCHours() + d.getUTCMinutes() / 60,
  };
}

const closure = (rows) => pairClosure(rows, { minsFor: mins45, now: NOW });

/* ── the slot arithmetic ────────────────────────────────────────────── */

check('a slot reads as a UTC date plus a UTC hour',
  slotStartMs({ date: '2026-09-18', utcHour: 13.5 }) === Date.parse('2026-09-18T13:30:00Z'));

check('a slot with no usable date has no start',
  slotStartMs({ date: 'someday', utcHour: 9 }) === null);

check('the end is the length plus the grace window',
  slotEndMs({ date: '2026-09-18', utcHour: 12 }, 45)
    === Date.parse('2026-09-18T12:45:00Z') + SLOT_GRACE_MS);

check('the grace window is the same 45 minutes the rest of the product uses',
  SLOT_GRACE_MS === 45 * MIN);

/* ── what keeps a conversation open ─────────────────────────────────── */

check('a pair with no bookings at all is open',
  closure([]).closed === false);

check('a request nobody has answered keeps it open',
  closure([at(-5000, 'pending')]).closed === false);

check('an alternative time nobody has accepted keeps it open',
  closure([at(-5000, 'rescheduled')]).closed === false);

check('a session still to come keeps it open',
  closure([at(120)]).closed === false);

check('a session happening right now keeps it open',
  closure([at(-10)]).closed === false);

check('a session inside its grace window keeps it open — an overrun is not an ending',
  closure([at(-60)]).closed === false,
  'started 60 min ago: 45 min long, so 15 min into the 45 min of grace');

check('a booking with an unreadable slot keeps it open rather than closing on a guess',
  closure([{ id: 'x', mentorId: 'm1', status: 'confirmed', date: 'nope', utcHour: 'nope' }]).closed === false);

/* ── what closes it ─────────────────────────────────────────────────── */

const past = closure([at(-200)]);
check('a session past its grace window closes the conversation', past.closed === true);
check('and says when it closed',
  past.closedAt === Date.parse('2026-09-18T08:40:00Z') + 45 * MIN + SLOT_GRACE_MS,
  String(past.closedAt));

check('a cancelled booking neither opens nor closes anything',
  closure([at(-200, 'cancelled')]).closed === false);

check('a declined request does not close a conversation either',
  closure([at(-200, 'declined')]).closed === false);

check('one live session outweighs any number of finished ones',
  closure([at(-500), at(-300), at(90)]).closed === false);

check('with several finished sessions it closes on the LAST of them',
  closure([at(-500), at(-200)]).closedAt === slotEndMs(at(-200), 45),
  'the most recent ending is the one that counts');

check('a completed session still closes on the clock, not on the mark',
  closure([at(-200, 'done')]).closed === true);

/* A shorter session ends sooner — the whole reason minsFor is a parameter. */
check('a 15-minute session closes 30 minutes before a 45-minute one would',
  pairClosure([at(-70)], { minsFor: () => 15, now: NOW }).closed === true
  && pairClosure([at(-70)], { minsFor: () => 45, now: NOW }).closed === false);

/* ── and the edge of the window itself ──────────────────────────────── */

const edge = at(-90);                       // ends exactly at NOW - 45 - 45 + 90 = NOW
check('open one millisecond before the window closes',
  pairClosure([edge], { minsFor: mins45, now: slotEndMs(edge, 45) - 1 }).closed === false);
check('closed on the millisecond it does',
  pairClosure([edge], { minsFor: mins45, now: slotEndMs(edge, 45) }).closed === true);

/* ── report ─────────────────────────────────────────────────────────── */

console.log('\n  When a conversation closes');
console.log('  ─────────────────────────────────────────────');
let bad = 0;
for (const [passed, name, extra] of results) {
  if (!passed) bad += 1;
  console.log(`  ${passed ? '✅' : '❌'} ${name}${passed || !extra ? '' : `  → ${extra}`}`);
}
console.log('  ─────────────────────────────────────────────');
console.log(`  ${results.length - bad}/${results.length} checks passed\n`);
process.exit(bad ? 1 : 0);
