/* ─────────────────────────────────────────────────────────────────────────
   A mentor is paid only for attending AT THE SCHEDULED TIME (Sept 2026).

   settlement.verdict() reads the room's attendance log. A mentor whose first
   arrival is more than `graceMinutes` (default 15) after the booked start is
   judged `mentor_no_show` — mentor ₹0, platform ₹0, founder refunded — and
   one who arrives inside the window is judged on the ordinary rules. Instant
   meetings have no slot and are unaffected.

     node scripts/test-attendance.js
   ───────────────────────────────────────────────────────────────────────── */

process.env.VWP_STORE = 'memory';
const { verdict } = await import('../gateway/money/settlement.js');

let pass = 0, fail = 0;
const ok = (t, c, d = '') => { c ? (pass++, console.log(`  ✓ ${t}`)) : (fail++, console.log(`  ✗ ${t}${d ? `\n      ${d}` : ''}`)); };

const MIN = 60_000;
const start = Date.now() - 3 * 3600_000;
const booking = { id: 'eb_t', sessionMins: 45, slot: { startsAt: start } };
const room = (mentorLateMin, { founderLateMin = 0 } = {}) => {
  const mFirst = start + mentorLateMin * MIN;
  const fFirst = start + founderLateMin * MIN;
  return {
    status: 'done',
    startedAt: Math.max(mFirst, fFirst),
    endedAt: start + 60 * MIN,
    attendance: {
      mentor: { firstAt: mFirst, lastAt: start + 60 * MIN, msPresent: (60 - mentorLateMin) * MIN, joins: 1 },
      founder: { firstAt: fFirst, lastAt: start + 60 * MIN, msPresent: (60 - founderLateMin) * MIN, joins: 1 },
    },
  };
};

console.log('\n  Attending at the scheduled time\n  ─────────────────────────────────────────────');
const onTime = await verdict(booking, { meeting: room(2) });
ok('on time: delivered, the mentor is paid', onTime.outcome === 'completed', JSON.stringify(onTime));

const edge = await verdict(booking, { meeting: room(15) });
ok('15 minutes late is still inside the window', edge.outcome === 'completed', JSON.stringify(edge));

const late = await verdict(booking, { meeting: room(22) });
ok('22 minutes late is not attending — mentor_no_show', late.outcome === 'mentor_no_show', JSON.stringify(late));
ok('  and the reason says how late', /22 minutes after the scheduled start/.test(late.reason), late.reason);

const instant = await verdict({ id: 'eb_i', sessionMins: 30, slot: null }, { meeting: room(40) });
ok('an instant meeting has no slot, so lateness does not apply', instant.outcome === 'completed', JSON.stringify(instant));

const absent = await verdict(booking, { meeting: { status: 'done', startedAt: start, endedAt: start + 60 * MIN,
  attendance: { founder: { firstAt: start, lastAt: start + 60 * MIN, msPresent: 60 * MIN, joins: 1 } } } });
ok('never joined is still mentor_no_show', absent.outcome === 'mentor_no_show', JSON.stringify(absent));

console.log(`\n  ${pass} passed${fail ? `, ${fail} FAILED` : ''}.\n`);
process.exit(fail ? 1 : 0);
