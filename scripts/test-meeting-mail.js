/* ─────────────────────────────────────────────────────────────────────────
   The three meeting emails, without a mail server.

   `sendMail` needs SMTP_HOST and a socket. Everything worth testing here
   happens before that: which notices a booking has earned, who each one is
   addressed to, and whether the times inside are right for the person reading
   them. All of that is pure, so this drives it directly.

   The times are the point. A booking is stored as a UTC date plus a UTC hour,
   and the same instant has to print as 7:30 PM to a founder at +5:30 and 2:00
   PM to a mentor at +0. Getting that wrong sends two people to one meeting at
   two different times, and it is exactly the kind of mistake that looks fine
   in every test written with both parties in the same zone — so neither party
   here is.

     node scripts/test-meeting-mail.js
     node scripts/test-meeting-mail.js --write   # also drop the HTML in /tmp
   ───────────────────────────────────────────────────────────────────────── */

import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

process.env.PUBLIC_URL ||= 'https://valwithproof.example';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const { __test, LEAD_MINUTES } = await import(join(ROOT, 'gateway/reminders.js'));
const { build, dueFor } = __test;

const results = [];
const check = (name, pass, note = '') => results.push([pass, name, note]);

/* ── the cast ───────────────────────────────────────────────────────────── */

const mentor = {
  id: 'm1', name: 'Priya Raman', email: 'priya@example.com',
  tzOff: 0, sessionMins: 45, meetLink: 'https://meet.google.com/abc-defg-hij',
};
const mentorNoMeet = { ...mentor, meetLink: '' };
const mentorNoEmail = { ...mentor, email: '' };
const founder = {
  founderId: 'f1', name: 'Abhishek Jyothi', email: 'abhishek@example.com',
  company: 'Loomly Ops', tzOff: 5.5,
};

const NOW = Date.parse('2026-09-01T09:00:00Z');
const iso = (ms) => new Date(ms).toISOString();

/* 14:00 UTC on 3 September: 2:00 PM for the mentor, 7:30 PM for the founder. */
const booking = {
  id: 'b1', mentorId: 'm1', status: 'pending',
  topic: 'Pricing & packaging',
  goal: 'Decide per-seat vs per-invoice before we quote three enterprise deals.',
  options: [
    { date: '2026-09-03', utcHour: 14 },
    { date: '2026-09-04', utcHour: 4 },
    { date: '2026-09-05', utcHour: 20 },
  ],
  date: '2026-09-03', utcHour: 14,
  meet: 'her-ujoj-rug', rated: false,
  createdAt: iso(NOW - 5 * 60_000),
};

const confirmed = {
  ...booking, status: 'confirmed', options: [{ date: '2026-09-03', utcHour: 14 }],
  confirmedAt: iso(NOW - 2 * 60_000),
};

/* ── which notices are due ──────────────────────────────────────────────── */

check('a fresh request earns exactly the request notice',
  JSON.stringify(dueFor(booking, NOW)) === '["requested"]',
  JSON.stringify(dueFor(booking, NOW)));

check('a fresh confirmation earns exactly the confirmation notice',
  JSON.stringify(dueFor(confirmed, NOW)) === '["confirmed"]',
  JSON.stringify(dueFor(confirmed, NOW)));

check('a confirmed booking is never announced as a request',
  !dueFor(confirmed, NOW).includes('requested'));

/* A request nobody swept up for two days is not news any more. */
const stale = { ...booking, createdAt: iso(NOW - 40 * 3600_000) };
check('a stale request is not announced', dueFor(stale, NOW).length === 0,
  JSON.stringify(dueFor(stale, NOW)));

const staleConfirm = { ...confirmed, confirmedAt: iso(NOW - 40 * 3600_000) };
check('a stale confirmation is not announced', dueFor(staleConfirm, NOW).length === 0,
  JSON.stringify(dueFor(staleConfirm, NOW)));

/* Inside the lead window, `starting` replaces `confirmed` rather than joining
   it — otherwise a late confirmation sends two mails in one sweep. */
const startMs = Date.parse('2026-09-03T14:00:00Z');
const soon = startMs - (LEAD_MINUTES - 2) * 60_000;
const lateConfirm = { ...confirmed, confirmedAt: iso(soon - 60_000) };
check('inside the lead window it is the reminder, not both',
  JSON.stringify(dueFor(lateConfirm, soon)) === '["starting"]',
  JSON.stringify(dueFor(lateConfirm, soon)));

check('nothing is sent about a meeting that has already begun',
  dueFor({ ...confirmed, confirmedAt: iso(startMs - 40 * 3600_000) },
    startMs + 10 * 60_000).length === 0);

check('a cancelled booking earns nothing',
  dueFor({ ...confirmed, status: 'cancelled' }, NOW).length === 0);

/* ── the request, to both ───────────────────────────────────────────────── */

const reqAll = build('requested', { b: booking, mentor, founder });
const req = reqAll.filter((m) => m.to === mentor.email);
const reqFounder = reqAll.find((m) => m.to === founder.email);

check('the request goes to both sides', reqAll.length === 2,
  reqAll.map((m) => m.to).join(','));
check('two separate request mails, not one with both addresses',
  reqAll.every((m) => typeof m.to === 'string' && !m.to.includes(',')));
check('the subject names the founder and the count',
  req[0]?.subject === 'Meeting request from Abhishek Jyothi — 3 times offered',
  req[0]?.subject);

/* 14:00, 04:00 and 20:00 UTC, on the mentor's own clock at +0. */
for (const t of ['2:00 PM', '4:00 AM', '8:00 PM']) {
  check(`the request lists ${t} on the mentor's clock`, req[0].text.includes(t));
}
check('the request does not print the founder\'s clock',
  !req[0].text.includes('7:30 PM'));
check('offered times are in order',
  req[0].text.indexOf('2:00 PM') < req[0].text.indexOf('4:00 AM')
  && req[0].text.indexOf('4:00 AM') < req[0].text.indexOf('8:00 PM'));
check('the request carries the brief', req[0].text.includes('per-seat vs per-invoice'));
check('the request links the portal',
  req[0].text.includes('https://valwithproof.example/mentor'));
check('the request says nothing is booked yet',
  /Nothing is booked until you do/.test(req[0].text));
check('a mentor with no address gets no request',
  build('requested', { b: booking, mentor: mentorNoEmail, founder })
    .every((m) => m.to === founder.email));

/* ── the request, to the founder ────────────────────────────────────────── */

check('the founder is told the request went',
  Boolean(reqFounder), reqAll.map((m) => m.to).join(','));
check('the founder subject names the mentor and the count',
  reqFounder?.subject === 'Request sent to Priya Raman — 3 times offered',
  reqFounder?.subject);
/* Their own clock, not the mentor's. 14:00 UTC is 7:30 PM at +5:30. */
check('the founder is shown 7:30 PM', reqFounder?.text.includes('7:30 PM'));
check('the founder is not shown the mentor\'s clock',
  !reqFounder?.text.includes('2:00 PM'));
check('the founder is told nothing is booked yet',
  /nothing is booked until they do/i.test(reqFounder?.text ?? ''));
check('the founder is promised the reminder',
  reqFounder?.text.includes(`${LEAD_MINUTES} minutes before`));
check('the founder is told a decline costs nothing',
  /refunded in full/i.test(reqFounder?.text ?? ''));
check('the founder request carries their own brief',
  reqFounder?.text.includes('per-seat vs per-invoice'));
check('a founder with no address gets no request copy',
  build('requested', { b: booking, mentor, founder: { ...founder, email: '' } })
    .every((m) => m.to === mentor.email));

/* ── the confirmation, to both ──────────────────────────────────────────── */

const conf = build('confirmed', { b: confirmed, mentor, founder });
const toFounder = conf.find((m) => m.to === founder.email);
const toMentor = conf.find((m) => m.to === mentor.email);

check('the confirmation goes to both sides', conf.length === 2,
  conf.map((m) => m.to).join(','));
check('two separate mails, not one with both addresses',
  conf.every((m) => typeof m.to === 'string' && !m.to.includes(',')));

check('the founder is told 7:30 PM', toFounder?.text.includes('7:30 PM'),
  toFounder?.subject);
check('the mentor is told 2:00 PM', toMentor?.text.includes('2:00 PM'),
  toMentor?.subject);
check('neither is shown the other\'s clock',
  !toFounder.text.includes('2:00 PM') && !toMentor.text.includes('7:30 PM'));

check('each is told who they are meeting',
  toFounder.text.includes('Priya Raman (mentor)')
  && toMentor.text.includes('Abhishek Jyothi (founder)'));
check('the subject carries the time', /Confirmed — .+, .+ at \d/.test(toFounder.subject),
  toFounder.subject);

check('the video link is there', toFounder.text.includes(mentor.meetLink));
check('the workspace link is absolute',
  toFounder.text.includes('https://valwithproof.example/meeting?id=mt-x-her-ujoj-rug'));
check('each side opens the workspace in its own role',
  toFounder.text.includes('role=founder') && toMentor.text.includes('role=mentor'));

const cal = /https:\/\/calendar\.google\.com\/calendar\/render\?\S+/.exec(toFounder.text)?.[0];
check('a calendar link is offered', !!cal);
const calQ = cal && new URL(cal).searchParams;
check('the calendar entry is the right 45 minutes',
  calQ?.get('dates') === '20260903T140000Z/20260903T144500Z', calQ?.get('dates'));
check('the calendar entry names the other person',
  /Priya Raman/.test(calQ?.get('text') ?? ''), calQ?.get('text'));
check('the calendar location is the video call',
  calQ?.get('location') === mentor.meetLink, calQ?.get('location'));
check('the confirmation promises the reminder',
  toFounder.text.includes(`${LEAD_MINUTES} minutes before it starts`));

/* ── the honest missing-link case ───────────────────────────────────────── */

const noMeet = build('confirmed', { b: confirmed, mentor: mentorNoMeet, founder })
  .find((m) => m.to === founder.email);
check('a missing Meet link is stated, not faked',
  noMeet.text.includes('There is no Google Meet link on this booking yet')
  && !/meet\.google\.com/.test(noMeet.text.replace(/https:\/\/calendar\S+/g, '')),
  noMeet.text.slice(0, 200));
check('the calendar entry falls back to the workspace',
  new URL(/https:\/\/calendar\S+/.exec(noMeet.text)[0]).searchParams
    .get('location').includes('/meeting?id='));
check('there is no Join button pointing nowhere',
  !/Join the video call<\/a>/.test(noMeet.html) && !/>Video link</.test(noMeet.html));
/* The HTML part used to carry one callout, so the "no link yet" warning
   displaced the founder's own brief — in the message where they most needed
   the context. Both belong. */
check('the brief survives alongside the missing-link warning',
  noMeet.html.includes('What this meeting is for')
  && noMeet.html.includes('per-seat vs per-invoice')
  && noMeet.html.includes('No Google Meet link on this booking yet'),
  `brief=${noMeet.html.includes('per-seat')} warn=${noMeet.html.includes('No Google Meet')}`);

/* ── the reminder still works ───────────────────────────────────────────── */

const rem = build('starting', { b: confirmed, mentor, founder });
check('the reminder goes to both sides', rem.length === 2);
check('the reminder subject leads with the countdown',
  rem[0].subject.startsWith(`Starts in ${LEAD_MINUTES} min`), rem[0].subject);

/* ── every message is well formed ───────────────────────────────────────── */

const all = [...req, ...conf, ...rem, noMeet];
check('every message has a subject, a text part and an HTML part',
  all.every((m) => m.subject && m.text?.trim() && m.html?.trim()));
check('no message leaks an undefined into its body',
  all.every((m) => !/undefined|\[object Object\]|NaN/.test(m.text + m.html)),
  all.find((m) => /undefined|\[object Object\]|NaN/.test(m.text + m.html))?.subject ?? '');
check('every HTML part closes its tags',
  all.every((m) => (m.html.match(/<div/g) ?? []).length === (m.html.match(/<\/div>/g) ?? []).length));
check('nothing a founder typed is injected raw into the HTML',
  build('confirmed', {
    b: { ...confirmed, goal: '<script>alert(1)</script>' }, mentor, founder,
  }).every((m) => !m.html.includes('<script>')));
check('the plain part is not just the HTML',
  all.every((m) => !m.text.includes('<div')));

if (process.argv.includes('--write')) {
  for (const [name, msg] of [['request', req[0]], ['confirmed', toFounder],
                             ['confirmed-no-meet', noMeet], ['starting', rem[0]]]) {
    const p = join(tmpdir(), `vwp-mail-${name}.html`);
    writeFileSync(p, msg.html);
    console.log(`  wrote ${p}`);
  }
}

/* ── report ─────────────────────────────────────────────────────────────── */

let bad = 0;
for (const [pass, name, note] of results) {
  if (!pass) bad += 1;
  console.log(`${pass ? '  ok  ' : '  FAIL'} ${name}${note && !pass ? `   → ${note}` : ''}`);
}
console.log(`\n${results.length - bad}/${results.length} checks passed`);
process.exit(bad ? 1 : 0);
