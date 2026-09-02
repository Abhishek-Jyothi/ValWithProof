/* ─────────────────────────────────────────────────────────────────────────
   The mail a meeting generates.

   Three moments in the life of a booking are worth an email, and this file
   sends all three:

     requested   a founder has offered times. The MENTOR is told, because
                 until they answer, nothing is happening and only they can
                 make it happen.
     confirmed   the mentor picked one. BOTH are told, each on their own
                 clock, with the video link, the workspace and a calendar
                 entry they can add in one press.
     starting    fifteen minutes out. Both again, and this one is written for
                 a phone lock screen.

   The mentor portal has promised reminders since it was written — there is a
   line under the availability grid saying an email goes out before every
   confirmed meeting — and for a long time nothing sent one. `starting` is what
   kept that promise. The other two are the rest of it: a request that sits
   unanswered because nobody was told it existed, and a confirmation a founder
   only discovers by reopening the app, are the same failure earlier in the
   sequence.

   ── how it works ────────────────────────────────────────────────────────────

   A sweep every SWEEP_MS. Each sweep asks the Experts service for every
   booking, works out which of the three notices each one is now due, and sends
   them. What has already gone out is recorded in a small file in DATA_DIR,
   keyed by booking AND notice, so a restart does not send anything twice.

   ── why a sweep, and why the Experts service is not asked to call us ────────

   A setTimeout per meeting would not survive a restart, would not notice a
   booking made after it was set, and would fire for meetings cancelled in
   between. A sweep reads the world as it currently is, every minute, and is
   stateless apart from "who has already been told".

   Having features/experts POST an event here instead would be faster and would
   put mail — and the founder identity resolution underneath it — inside a
   feature engine that has no business knowing about either. It would also fail
   silently the one time it matters: if this process is restarting when the
   booking is made, the event is gone forever. The sweep picks it up a minute
   later. A minute of latency on "you have a meeting request" is not a cost
   worth trading correctness for.

   ── what it deliberately does not do ────────────────────────────────────────

   Instant meetings. Those start the moment the mentor accepts, so a
   fifteen-minute warning about one is a message about something that already
   happened. Only scheduled bookings with an agreed slot are in scope.

   Cancellations. Nothing here tells the other side a meeting is off — see
   NOTICES below for where that would slot in when it is wanted.
   ───────────────────────────────────────────────────────────────────────── */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DATA_DIR, PROXY, PUBLIC_URL } from './config.js';
import { founderById } from './auth.js';
import { ownerOf as bookingOwner } from './money/ownership.js';
import { mailEnabled, mailStatus, sendMail } from './mail.js';
import * as notifications from './notifications.js';

/* How far ahead of the meeting the last email goes out. */
export const LEAD_MINUTES = Number(process.env.REMINDER_LEAD_MINUTES || 15);

/* How often the world is re-read. A minute is the resolution of the thing
   being announced, so a minute is as often as this can usefully run. */
const SWEEP_MS = 60_000;

/* Never send a reminder for a meeting that has already started. If the process
   was down over the window, the moment has passed, and "starts in 15 minutes"
   about something that began ten minutes ago is worse than silence. */
const GRACE_MINUTES = 1;

/**
 * How stale a status change may be and still be worth announcing.
 *
 * This exists for one specific morning: the first time this runs against a
 * deployment that already has bookings in it. The ledger is empty, so without
 * a gate every pending booking ever made would be announced to its mentor as a
 * fresh request, and every confirmed one re-confirmed to both sides — dozens
 * of emails about things that happened weeks ago, sent by an upgrade.
 *
 * Anything older than this is marked as handled without being sent, which is
 * also what makes the gate safe to widen or narrow later: the ledger records
 * the decision, so changing the number never re-opens the past.
 */
const ANNOUNCE_WINDOW_MS =
  Math.max(1, Number(process.env.BOOKING_MAIL_MAX_AGE_HOURS || 24)) * 3600_000;

const STORE = join(DATA_DIR, 'reminders_sent.json');
const KEEP_MS = 3 * 24 * 3600 * 1000;     // forget a sent record after three days

/* The three notices, in the order a booking earns them. Adding a fourth —
   `cancelled`, say — means a case in `dueFor`, a branch in `recipients` and a
   composer, and nothing else: the ledger, the age gate and the sweep are all
   keyed by this name already. */
const KINDS = ['requested', 'confirmed', 'starting'];

/* Statuses that mean an agreed meeting exists. */
const LIVE = ['confirmed', 'rescheduled'];

let timer = null;
let sent = {};                            // `${bookingId}|${kind}` -> ISO sent-at
let loaded = false;

/* ── the ledger of what has already gone out ───────────────────────────── */

/**
 * Read the ledger, once per process.
 *
 * Called from `sweep` rather than only from `startReminders`, and that is the
 * difference between idempotent and nearly idempotent. `sent` starts empty in
 * a fresh process, so a sweep that ran without reading the file first would
 * consider every already-notified booking unnotified and send the whole
 * fifteen-minute window a second time — every restart, and a restart during
 * that window is exactly when a deploy is most likely to happen.
 *
 * Old ledgers are migrated on the way in. Before this file sent more than one
 * kind of message the key was a bare booking id, and every one of those means
 * "the fifteen-minute reminder went out". Read as a modern key it would mean
 * nothing at all, and the first sweep after an upgrade would send that
 * reminder again to everybody inside the window.
 */
function load() {
  if (loaded) return;
  loaded = true;
  try {
    if (existsSync(STORE)) sent = JSON.parse(readFileSync(STORE, 'utf8')) || {};
  } catch {
    /* A corrupt ledger means "nobody has been told", which risks one duplicate
       email and never risks a missed meeting. That is the right way round. */
    sent = {};
  }
  for (const [k, at] of Object.entries(sent)) {
    if (!k.includes('|')) {
      sent[`${k}|starting`] = at;
      delete sent[k];
    }
  }
}

function save() {
  try {
    mkdirSync(DATA_DIR, { recursive: true });
    /* Prune on the way out rather than in a job of its own: this file is
       written a handful of times a day and would otherwise grow forever. */
    const cutoff = Date.now() - KEEP_MS;
    for (const [id, at] of Object.entries(sent)) {
      if (new Date(at).getTime() < cutoff) delete sent[id];
    }
    writeFileSync(STORE, JSON.stringify(sent, null, 2));
  } catch (err) {
    console.log(`  !! could not write the reminder ledger: ${err.message}`);
  }
}

const already = (id, kind) => Boolean(sent[`${id}|${kind}`]);
const record = (id, kind, now) => { sent[`${id}|${kind}`] = new Date(now).toISOString(); };

/* ── time ───────────────────────────────────────────────────────────────── */

/** A booking's start, in real time. Slots are a UTC date plus a UTC hour. */
function startsAt(booking) {
  return slotAt(booking?.date, booking?.utcHour);
}

function slotAt(date, utcHour) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? '')) return null;
  const h = Number(utcHour);
  if (!Number.isFinite(h)) return null;
  const t = Date.parse(`${date}T00:00:00Z`);
  if (Number.isNaN(t)) return null;
  return t + h * 3600_000;
}

const stamp = (s) => {
  const t = Date.parse(s ?? '');
  return Number.isNaN(t) ? null : t;
};

/**
 * A wall-clock time for somebody at a given UTC offset.
 *
 * Offsets here are hours as a NUMBER, including the half-hours — India is 5.5
 * — which is why this does the arithmetic rather than handing an IANA zone to
 * Intl. The rest of the product stores tzOff exactly this way.
 */
function localTime(ms, offsetHours) {
  const d = new Date(ms + (Number(offsetHours) || 0) * 3600_000);
  const hh = d.getUTCHours();
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  const ap = hh >= 12 ? 'PM' : 'AM';
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  const day = d.toLocaleDateString('en-GB',
    { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
  return { time: `${h12}:${mm} ${ap}`, day };
}

const absolute = (path) => {
  const base = String(PUBLIC_URL || '').replace(/\/$/, '');
  return base ? base + path : path;
};

/**
 * A one-press "add this to my calendar" link.
 *
 * Google's TEMPLATE URL rather than an .ics attachment: it opens in a browser
 * on every device without anything being downloaded, and an attachment on a
 * transactional mail is the fastest route into a spam folder there is.
 *
 * `location` is the line a phone turns into a Join button on the lock screen,
 * so it gets the video link when there is one and the workspace when there is
 * not — never nothing, and never a link that goes to an error page.
 */
function calendarLink({ startMs, minutes, title, details, location }) {
  const end = startMs + minutes * 60_000;
  const pad = (n) => String(n).padStart(2, '0');
  const z = (ms) => {
    const d = new Date(ms);
    return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`
      + `T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`;
  };
  const q = new URLSearchParams({
    action: 'TEMPLATE', text: title, dates: `${z(startMs)}/${z(end)}`, details, location,
  });
  return `https://calendar.google.com/calendar/render?${q}`;
}

/* ── the messages ───────────────────────────────────────────────────────── */

const esc = (s) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Roboto,Helvetica,Arial,sans-serif";

/**
 * The shell every one of these messages is printed in.
 *
 * Factored out so the three of them are recognisably one product rather than
 * three mails that happen to come from the same address — a founder who gets a
 * request, a confirmation and a reminder about the same meeting should be able
 * to see at a glance that they belong together.
 *
 * Table-based rows and inline styles throughout: a mail client is not a
 * browser, half of them delete a <style> block, and flexbox is a lottery.
 */
function shell({ eyebrow, headline, sub, rows, callouts = [], actions = [] }) {
  const TONES = {
    quiet: { bg: '#F0FBF9', border: '#CCF5EF', ink: '#334155' },
    warn: { bg: '#FEF3C7', border: 'rgba(251,191,36,.4)', ink: '#B45309' },
  };

  const rowHtml = (rows ?? [])
    .filter(([, v]) => v)
    .map(([k, v, strong]) => `
    <tr><td style="padding:5px 0;color:#64748B;width:92px;vertical-align:top">${esc(k)}</td>
        <td style="padding:5px 0;${strong ? 'font-weight:700' : 'font-weight:600'}">${v}</td></tr>`)
    .join('');

  /* Callouts are a LIST, and that is a bug fix rather than a generalisation.
     There used to be one slot, and a confirmation with no Meet link on it put
     the "no link yet" warning in that slot — which silently pushed the
     founder's own brief out of the HTML part. The one recipient most in need
     of context about the meeting was the one who stopped being shown it. Both
     now render, in the order given. */
  const calloutHtml = callouts.filter(Boolean).map((c) => {
    const t = TONES[c.tone] ?? TONES.quiet;
    return `<div style="margin-top:14px;background:${t.bg};border:1px solid ${t.border};
      border-radius:11px;padding:12px 14px;font-size:13.5px;color:${t.ink}">
      ${c.label ? `<div style="font-size:10.5px;font-weight:800;letter-spacing:.05em;
        text-transform:uppercase;color:#64748B;margin-bottom:5px">${esc(c.label)}</div>` : ''}
      ${c.html ?? esc(c.text)}</div>`;
  }).join('');

  const actionHtml = actions.filter(Boolean).map((a, i) => (a.primary
    ? `<a href="${esc(a.href)}" style="display:inline-block;background:#0E7C70;color:#fff;
         text-decoration:none;font-weight:700;font-size:14px;padding:11px 20px;border-radius:10px;
         margin:0 8px 8px 0">${esc(a.label)}</a>`
    : `<a href="${esc(a.href)}" style="display:inline-block;color:#0B6A61;text-decoration:none;
         font-weight:600;font-size:14px;padding:11px ${i ? '4px' : '0'};margin:0 8px 8px 0"
         >${esc(a.label)}</a>`)).join('');

  return `
<div style="font-family:${FONT};font-size:15px;line-height:1.6;color:#0F2137;
            max-width:560px;margin:0 auto;padding:8px">
  <div style="background:#0F2137;border-radius:14px;padding:20px 22px;color:#fff">
    <div style="font-size:11px;font-weight:800;letter-spacing:.09em;text-transform:uppercase;
                color:#2DD4BF">ValWithProof</div>
    <div style="font-size:21px;font-weight:800;letter-spacing:-.5px;margin-top:8px">
      ${esc(headline)}</div>
    ${sub ? `<div style="margin-top:6px;color:rgba(255,255,255,.82);font-size:14px">${esc(sub)}</div>` : ''}
  </div>

  ${rowHtml ? `<table role="presentation" cellpadding="0" cellspacing="0"
     style="width:100%;margin-top:18px;font-size:14px">${rowHtml}</table>` : ''}

  ${calloutHtml}

  ${actionHtml ? `<div style="margin-top:18px">${actionHtml}</div>` : ''}

  <div style="margin-top:22px;padding-top:14px;border-top:1px solid rgba(15,33,55,.1);
              font-size:12px;color:#64748B">
    ${esc(eyebrow)} You do not need to reply to it.</div>
</div>`.trim();
}

/**
 * "You have a meeting request."
 *
 * Written for the person who has to do something. The subject names the
 * founder and says how many times are on the table, because a mentor deciding
 * whether to open this now is deciding whether it is answerable now.
 *
 * Every offered time is listed, on the MENTOR'S clock — they are the one
 * choosing, and a list of times in somebody else's zone is a list they have to
 * do arithmetic on before they can answer.
 */
function composeRequest({ mentorName, founderName, founderCompany, topic, goal, mins,
                          slots, portalUrl }) {
  const n = slots.length;
  const subject = n === 1
    ? `Meeting request from ${founderName} — one time offered`
    : `Meeting request from ${founderName} — ${n} times offered`;

  const lines = [
    `Hello${mentorName ? ` ${mentorName}` : ''},`,
    '',
    `${founderName}${founderCompany ? ` (${founderCompany})` : ''} has asked for a `
      + `${mins}-minute meeting and offered ${n === 1 ? 'a time' : `${n} times`}.`,
    '',
    `  Topic  ${topic}`,
    `  Length ${mins} minutes`,
    '',
    n === 1 ? 'The time offered:' : 'The times offered:',
    ...slots.map((s) => `  ${s.day}, ${s.time} your time`),
    '',
  ];
  if (goal) lines.push('What they want out of it:', `  ${goal}`, '');
  lines.push('Confirm one of them in your portal:', `  ${portalUrl}`, '',
    'Nothing is booked until you do — the founder is waiting on this.', '',
    '—', 'ValWithProof', 'This is an automatic notification.');

  const slotHtml = slots.map((s) => `
    <div style="padding:7px 0;border-bottom:1px solid rgba(15,33,55,.07);font-size:14px">
      <b style="font-weight:700">${esc(s.day)}, ${esc(s.time)}</b>
      <span style="color:#64748B;font-weight:400"> your time</span></div>`).join('');

  return {
    subject,
    text: lines.join('\n'),
    html: shell({
      eyebrow: 'This is an automatic notification from ValWithProof.',
      headline: 'You have a meeting request',
      sub: `${founderName}${founderCompany ? ` · ${founderCompany}` : ''}`,
      rows: [
        ['Topic', esc(topic), true],
        ['Length', `${mins} minutes`],
        [n === 1 ? 'Time offered' : 'Times offered',
          `<div style="margin-top:-6px">${slotHtml}</div>`],
      ],
      callouts: [goal ? { label: 'What they want out of it', text: goal } : null],
      actions: [{ href: portalUrl, label: 'Confirm a time', primary: true }],
    }),
  };
}

/**
 * "Your request is with them."
 *
 * The founder's copy of the same moment, and it did not exist. A founder
 * picked three times, paid where the mentor charges, pressed the button — and
 * received nothing. Everything after that point happened somewhere they were
 * not looking: the mentor was emailed, the bell filled, and the person who
 * had just spent money got a toast that scrolled away.
 *
 * So this is not a receipt and it is not a confirmation. It is the one thing
 * a founder actually needs at that moment, said plainly: it has gone, here is
 * exactly what you asked for, here is when to expect an answer, and here is
 * what happens if the answer is no. Nothing in it may read as "booked" —
 * `composeConfirmed` is the mail that gets to say that, and a founder who
 * confuses the two turns up to a meeting nobody agreed to.
 *
 * Times are on the FOUNDER'S clock, for the same reason the mentor's copy is
 * on theirs: a list of times in somebody else's zone is a list you have to do
 * arithmetic on before you can read it.
 */
function composeRequested({ founderName, mentorName, topic, goal, mins, slots,
                            priceLine, meetingsUrl }) {
  const n = slots.length;
  const subject = `Request sent to ${mentorName} — ${n === 1 ? 'one time' : `${n} times`} offered`;

  const lines = [
    `Hello${founderName ? ` ${founderName}` : ''},`,
    '',
    `Your request for a ${mins}-minute meeting is with ${mentorName}. They pick one`,
    'of the times you offered, and nothing is booked until they do.',
    '',
    `  Topic  ${topic}`,
    `  Length ${mins} minutes`,
    ...(priceLine ? [`  Cost   ${priceLine}`] : []),
    '',
    n === 1 ? 'The time you offered:' : 'The times you offered:',
    ...slots.map((s) => `  ${s.day}, ${s.time} your time`),
    '',
  ];
  if (goal) lines.push('What you asked to cover:', `  ${goal}`, '');
  lines.push(
    'What happens next:',
    `  • ${mentorName} confirms one of these times, or offers another.`,
    '  • You get an email the moment they do.',
    `  • We email you again ${LEAD_MINUTES} minutes before the meeting starts.`,
    '  • If they cannot make it, nothing is charged — any payment is',
    '    refunded in full, automatically.',
    '',
    'Your meetings:', `  ${meetingsUrl}`, '',
    '—', 'ValWithProof', 'This is an automatic notification.');

  const slotHtml = slots.map((s) => `
    <div style="padding:7px 0;border-bottom:1px solid rgba(15,33,55,.07);font-size:14px">
      <b style="font-weight:700">${esc(s.day)}, ${esc(s.time)}</b>
      <span style="color:#64748B;font-weight:400"> your time</span></div>`).join('');

  return {
    subject,
    text: lines.join('\n'),
    html: shell({
      eyebrow: 'This is an automatic notification from ValWithProof.',
      headline: 'Your request is on its way',
      sub: `${mentorName} has ${n === 1 ? 'the time' : 'the times'} you offered`,
      rows: [
        ['Mentor', esc(mentorName), true],
        ['Topic', esc(topic)],
        ['Length', `${mins} minutes`],
        ...(priceLine ? [['Cost', esc(priceLine)]] : []),
        [n === 1 ? 'Time offered' : 'Times offered',
          `<div style="margin-top:-6px">${slotHtml}</div>`],
      ],
      callouts: [
        goal ? { label: 'What you asked to cover', text: goal } : null,
        {
          label: 'What happens next',
          html: `<div style="font-size:13.5px;line-height:1.7">
            ${esc(mentorName)} confirms one of these times or offers another, and you are
            emailed the moment they do. We will email you again
            ${LEAD_MINUTES} minutes before it starts.
            <div style="margin-top:8px;color:#64748B">Nothing is booked until they accept.
            If they cannot make it, any payment is refunded in full, automatically.</div>
          </div>`,
        },
      ],
      actions: [{ href: meetingsUrl, label: 'See your meetings', primary: true }],
    }),
  };
}

/**
 * "Confirmed."
 *
 * The same facts to both sides, each written for the person reading it: their
 * own clock, the other person's name, and the role that person plays. One mail
 * addressed to both would have to pick a clock and a point of view, and would
 * be wrong for whoever it was not written for.
 */
function composeConfirmed({ forWhom, otherName, otherRole, topic, goal, when, mins,
                           meetUrl, roomUrl, calUrl }) {
  const subject = `Confirmed — ${otherName}, ${when.day} at ${when.time}`;

  const lines = [
    `Hello${forWhom ? ` ${forWhom}` : ''},`,
    '',
    `Your ${mins}-minute meeting with ${otherName} (${otherRole}) is confirmed.`,
    '',
    `  When   ${when.day}, ${when.time} your time`,
    `  Topic  ${topic}`,
    `  Length ${mins} minutes`,
    '',
  ];
  if (goal) lines.push('What this meeting is for:', `  ${goal}`, '');
  if (meetUrl) lines.push('Join the video call when it starts:', `  ${meetUrl}`, '');
  else {
    lines.push(
      'There is no Google Meet link on this booking yet. The mentor adds it',
      'from their portal, and it appears in the workspace the moment they do.',
      '');
  }
  lines.push('The workspace — brief, chat, files and notes:', `  ${roomUrl}`, '',
    'Add it to your calendar:', `  ${calUrl}`, '',
    `We will email you again ${LEAD_MINUTES} minutes before it starts.`, '',
    '—', 'ValWithProof', 'This is an automatic notification.');

  return {
    subject,
    text: lines.join('\n'),
    html: shell({
      eyebrow: 'This is an automatic notification from ValWithProof.',
      headline: 'Your meeting is confirmed',
      sub: `with ${otherName} · ${otherRole}`,
      rows: [
        ['When', `${esc(when.day)}, ${esc(when.time)} `
          + '<span style="color:#64748B;font-weight:400">your time</span>', true],
        ['Topic', esc(topic)],
        ['Length', `${mins} minutes`],
      ],
      callouts: [
        goal ? { label: 'What this meeting is for', text: goal } : null,
        meetUrl ? null : {
          tone: 'warn',
          text: 'No Google Meet link on this booking yet. The mentor adds it from '
            + 'their portal, and it appears in the workspace the moment they do.',
        },
      ],
      actions: [
        { href: calUrl, label: 'Add to calendar', primary: true },
        meetUrl ? { href: meetUrl, label: 'Video link' } : null,
        { href: roomUrl, label: 'Open the workspace →' },
      ],
    }),
  };
}

/**
 * "Starts in 15 minutes."
 *
 * Written for a phone lock screen first: the subject line alone has to carry
 * who, and how long. Somebody glancing at a notification fifteen minutes
 * before a call should not have to open the mail to learn whether they need to
 * move.
 *
 * Both a plain and an HTML part — see mail.js. The plain part is not a
 * fallback nobody reads; it is what a watch and a notification preview show.
 */
function composeStarting({ forWhom, otherName, otherRole, topic, goal, when, mins,
                           meetUrl, roomUrl }) {
  const subject = `Starts in ${LEAD_MINUTES} min — your ${mins}-minute meeting with ${otherName}`;

  const lines = [
    `Hello${forWhom ? ` ${forWhom}` : ''},`,
    '',
    `Your meeting with ${otherName} (${otherRole}) starts in about ${LEAD_MINUTES} minutes.`,
    '',
    `  When   ${when.day}, ${when.time} your time`,
    `  Topic  ${topic}`,
    `  Length ${mins} minutes`,
    '',
  ];
  if (goal) lines.push('What this meeting is for:', `  ${goal}`, '');
  if (meetUrl) lines.push('Join the video call:', `  ${meetUrl}`, '');
  else {
    lines.push(
      'There is no Google Meet link on this booking yet. The mentor adds it',
      'from their portal, and it appears in the workspace the moment they do.',
      '');
  }
  lines.push('Open the workspace — brief, chat, files and notes:', `  ${roomUrl}`, '',
    '—', 'ValWithProof', 'This is an automatic reminder. You do not need to reply to it.');

  return {
    subject,
    text: lines.join('\n'),
    html: shell({
      eyebrow: 'This is an automatic reminder from ValWithProof.',
      headline: `Starts in ${LEAD_MINUTES} minutes`,
      sub: `with ${otherName} · ${otherRole}`,
      rows: [
        ['When', `${esc(when.day)}, ${esc(when.time)} `
          + '<span style="color:#64748B;font-weight:400">your time</span>', true],
        ['Topic', esc(topic)],
        ['Length', `${mins} minutes`],
      ],
      callouts: [
        goal ? { label: 'What this meeting is for', text: goal } : null,
        meetUrl ? null : {
          tone: 'warn',
          text: 'No Google Meet link on this booking yet. The mentor adds it from '
            + 'their portal, and it appears in the workspace the moment they do.',
        },
      ],
      actions: [
        meetUrl ? { href: meetUrl, label: 'Join the video call', primary: true } : null,
        { href: roomUrl, label: 'Open the workspace →' },
      ],
    }),
  };
}

/* ── which notices a booking is due ─────────────────────────────────────── */

/**
 * The notices this booking has earned and not yet been sent.
 *
 * Two rules that are easy to miss and both matter:
 *
 *   * `requested` is only ever due while the booking is still pending. A
 *     mentor who has already confirmed does not want to be told there is
 *     something waiting for them, and a sweep that missed the pending window
 *     entirely should say nothing rather than something stale.
 *
 *   * `confirmed` gives way to `starting`. A meeting confirmed twenty minutes
 *     before it begins would otherwise produce two emails inside one sweep,
 *     and the second one contains everything the first one did.
 */
function dueFor(b, now) {
  const out = [];

  if (b.status === 'pending' && fresh(b.createdAt, now)) out.push('requested');

  if (LIVE.includes(b.status)) {
    const start = startsAt(b);
    const minsAway = start === null ? null : (start - now) / 60_000;
    /* The window: inside the lead time, and not already begun. Both ends
       matter — the upper because this is a reminder rather than an
       announcement, the lower because a meeting that has started does not
       need warning about. */
    const starting = minsAway !== null
      && minsAway <= LEAD_MINUTES && minsAway >= -GRACE_MINUTES;

    if (starting) out.push('starting');
    else if (fresh(b.confirmedAt ?? b.createdAt, now)) out.push('confirmed');
  }

  return out.filter((k) => !already(b.id, k));
}

const fresh = (iso, now) => {
  const t = stamp(iso);
  return t !== null && now - t <= ANNOUNCE_WINDOW_MS;
};

/* ── the sweep ──────────────────────────────────────────────────────────── */

async function allBookings() {
  const port = PROXY.find((p) => p.prefix === '/f/experts')?.port;
  if (!port) return [];
  try {
    const r = await fetch(`http://127.0.0.1:${port}/api/bookings`, {
      signal: AbortSignal.timeout(6000),
    });
    if (!r.ok) return [];
    const list = await r.json();
    return Array.isArray(list) ? list : [];
  } catch {
    return [];         // Experts is not running in this deploy, or is restarting
  }
}

/**
 * One pass.
 *
 * Exported so the test script can run a single sweep against a fixed clock
 * instead of waiting fifteen minutes for the real one.
 */
export async function sweep({ mentorById, onNotify, now = Date.now() } = {}) {
  /* This used to bail out here when SMTP was not configured, and that was
     right when the only thing it did was send mail. It now also fills the
     bell in both consoles, which needs no mail server at all — so a deploy
     with mail off was a deploy where a confirmed booking notified nobody
     anywhere, for a reason that had nothing to do with notifications.

     The two channels are tracked separately in the ledger (see `record`), so
     switching mail on later sends the mail without re-ringing bells that were
     rung days ago, and switching it off does not re-notify. */
  const mailOn = mailEnabled();
  load();

  const bookings = await allBookings();
  let considered = 0;
  let delivered = 0;
  let belled = 0;
  let dirty = false;

  for (const b of bookings) {
    const kinds = dueFor(b, now);
    if (!kinds.length) continue;

    const mentor = mentorById?.(b.mentorId) ?? b._mentor ?? null;
    const ownerId = await bookingOwner(b.id).catch(() => null);
    const founder = ownerId ? founderById(ownerId) : null;

    /* The bell first, and independently: it is the channel that always works,
       it costs nothing, and a mail server that is down must not also take out
       the notification that does not need one. */
    for (const kind of kinds) {
      if (already(b.id, `${kind}|bell`)) continue;
      const rows = bellFor(kind, { b, mentor, founder, ownerId });
      if (!rows.length) { record(b.id, `${kind}|bell`, now); dirty = true; continue; }
      for (const row of rows) {
        try {
          const stored = await notifications.push(row);
          belled += 1;
          onNotify?.(stored);
        } catch (err) {
          console.log(`  !! [bell] booking ${b.id} · ${kind}: ${err.message}`);
        }
      }
      record(b.id, `${kind}|bell`, now);
      dirty = true;
    }

    if (!mailOn) continue;

    for (const kind of kinds) {
      if (already(b.id, kind)) continue;
      considered += 1;
      const outbox = build(kind, { b, mentor, founder });

      if (!outbox.length) {
        /* Nobody this notice is for has an address on file. Recorded as
           handled so the booking is not reconsidered every minute until it
           starts — there is nothing a later sweep would do differently. */
        console.log(`  [mail] booking ${b.id} · ${kind} — no address to send to, skipped`);
        record(b.id, kind, now);
        dirty = true;
        continue;
      }

      const results = await Promise.all(outbox.map((m) => sendMail(m)));
      const good = results.filter((r) => r.ok).length;
      delivered += good;

      for (const r of results) {
        if (!r.ok) console.log(`  !! [mail] booking ${b.id} · ${kind}: ${r.error}`);
      }

      /* Marked sent only when at least one actually went. A total failure — the
         mail server was down for a moment — leaves it unmarked so the next
         sweep tries again, which is the whole reason the reminder window is
         fifteen minutes wide and the sweep runs every minute. */
      if (good) {
        record(b.id, kind, now);
        dirty = true;
        console.log(`  [mail] booking ${b.id} · ${kind} — ${good} of ${outbox.length} sent`);
      }
    }
  }

  if (dirty) save();
  return { considered, sent: delivered, belled, mail: mailOn };
}

/**
 * The same three moments, as notifications rather than as mail.
 *
 * Deliberately terser than the emails. A notification is read in a panel a
 * person opened for two seconds, next to five others; it has to say who, what
 * and when in a title and one line, and everything else belongs on the page it
 * links to. The email can afford a table because it arrives alone.
 *
 * Deduped on the BOOKING, not the notice: a booking that is requested, then
 * confirmed, then about to start is one thing that changed three times, and
 * three rows about it would bury everything else in the panel.
 */
function bellFor(kind, { b, mentor, founder, ownerId }) {
  const start = startsAt(b);
  const mins = mentor?.sessionMins ?? 45;
  const topic = b.topic || 'Mentor session';
  const mentorName = mentor?.name || 'your mentor';
  const founderName = founder?.name || b.founderName || 'A founder';
  const key = `booking:${b.id}`;
  const out = [];

  const at = (offset) => (start === null ? null : localTime(start, offset));
  const forFounder = ownerId ? at(founder?.tzOff ?? 5.5) : null;
  const forMentor = mentor?.id ? at(mentor?.tzOff ?? 0) : null;

  if (kind === 'requested') {
    const n = b.options?.length || 1;
    if (mentor?.id) {
      out.push({
        role: 'mentor', sub: mentor.id, kind: 'booking-requested',
        title: `${founderName} asked for a meeting`,
        body: `${topic} · ${n === 1 ? 'one time' : `${n} times`} offered`,
        href: '/mentor', meta: { bookingId: b.id }, dedupeKey: key,
      });
    }
    /* The founder's side of the same fact. Quiet — it is not news to the
       person who just pressed the button — but a request that leaves no trace
       anywhere the founder can look is a request they cannot tell went. */
    if (ownerId) {
      out.push({
        role: 'founder', sub: ownerId, kind: 'booking-requested',
        title: `Request sent to ${mentorName}`,
        body: `${topic} · ${n === 1 ? 'one time' : `${n} times`} offered — waiting on them`,
        href: '/app/meetings', meta: { bookingId: b.id }, dedupeKey: key,
      });
    }
    return out;
  }

  if (kind === 'confirmed') {
    if (ownerId && forFounder) {
      out.push({
        role: 'founder', sub: ownerId, kind: 'booking-confirmed',
        title: `${mentorName} confirmed your meeting`,
        body: `${forFounder.day}, ${forFounder.time} · ${topic}`,
        href: '/app/meetings', meta: { bookingId: b.id }, dedupeKey: key,
      });
    }
    if (mentor?.id && forMentor) {
      out.push({
        role: 'mentor', sub: mentor.id, kind: 'booking-confirmed',
        title: `Meeting with ${founderName} is set`,
        body: `${forMentor.day}, ${forMentor.time} · ${topic}`,
        href: '/mentor', meta: { bookingId: b.id }, dedupeKey: key,
      });
    }
    return out;
  }

  if (kind === 'starting') {
    const body = `${mins} minutes · ${topic}`;
    if (ownerId) {
      out.push({
        role: 'founder', sub: ownerId, kind: 'meeting-soon',
        title: `Your meeting with ${mentorName} starts in ${LEAD_MINUTES} min`,
        body, href: '/app/meetings', meta: { bookingId: b.id }, dedupeKey: key,
      });
    }
    if (mentor?.id) {
      out.push({
        role: 'mentor', sub: mentor.id, kind: 'meeting-soon',
        title: `Your meeting with ${founderName} starts in ${LEAD_MINUTES} min`,
        body, href: '/mentor', meta: { bookingId: b.id }, dedupeKey: key,
      });
    }
  }
  return out;
}

/**
 * One notice, turned into the messages it consists of.
 *
 * Returns an array of `{ to, subject, text, html }`. Two emails rather than one
 * with both addresses in the To line, wherever both sides are written to: each
 * gets the time in their own offset and is told who they are meeting, and it
 * also stops the two of them seeing each other's address in a header.
 */
function build(kind, { b, mentor, founder }) {
  const mins = mentor?.sessionMins ?? 45;
  const topic = b.topic || 'Mentor session';
  const goal = (b.goal || '').slice(0, 400);
  const meetUrl = mentor?.meetLink || b.meetUrl || '';
  const room = (role) => absolute(`/meeting?id=${encodeURIComponent(`mt-x-${b.meet}`)}&role=${role}`);
  const founderName = founder?.name || b.founderName || 'A founder';
  const mentorName = mentor?.name || 'your mentor';
  const out = [];

  if (kind === 'requested') {
    /* Fall back to the agreed slot when `options` is missing: a booking made
       before options existed, or one already narrowed to a single time, still
       has a time worth printing. Computed once, in UTC, and then rendered on
       each side's own clock below — the two mails describe the same times and
       must not be able to disagree about which ones they are. */
    const offeredMs = (b.options?.length ? b.options : [{ date: b.date, utcHour: b.utcHour }])
      .map((o) => slotAt(o.date, o.utcHour))
      .filter((ms) => ms !== null)
      .sort((x, y) => x - y);
    if (!offeredMs.length) return out;

    if (mentor?.email) {
      out.push({
        to: mentor.email,
        ...composeRequest({
          mentorName: (mentor.name || '').split(' ')[0],
          founderName,
          founderCompany: founder?.company || '',
          topic, goal, mins,
          slots: offeredMs.map((ms) => localTime(ms, mentor.tzOff ?? 0)),
          portalUrl: absolute('/mentor'),
        }),
      });
    }

    /* And the founder's own copy. This half used not to exist: the person who
       had just chosen three times, and possibly paid, was the only one in the
       transaction told nothing. See composeRequested. */
    if (founder?.email) {
      const paid = Number(b.priceInr ?? mentor?.sessionPriceInr ?? 0) > 0;
      out.push({
        to: founder.email,
        ...composeRequested({
          founderName: (founder.name || '').split(' ')[0],
          mentorName,
          topic, goal, mins,
          slots: offeredMs.map((ms) => localTime(ms, founder.tzOff ?? 5.5)),
          priceLine: paid
            ? `₹${Number(b.priceInr ?? mentor?.sessionPriceInr ?? 0).toLocaleString('en-IN')} `
              + '— refunded in full if they cannot make it'
            : 'Free — this mentor is not charging for this session',
          meetingsUrl: absolute('/app/meetings'),
        }),
      });
    }
    return out;
  }

  const start = startsAt(b);
  if (start === null) return out;

  if (kind === 'confirmed') {
    const calFor = (who) => calendarLink({
      startMs: start, minutes: mins,
      title: `ValWithProof · ${who === 'founder' ? mentorName : founderName} — ${topic}`,
      details: [
        goal, '',
        meetUrl
          ? `Video: ${meetUrl}`
          : 'Video: your mentor has not added their Google Meet link yet — it will '
            + 'appear in the workspace below.',
        `Workspace (brief, chat, files, notes): ${room(who)}`,
      ].join('\n'),
      location: meetUrl || room(who),
    });

    if (founder?.email) {
      out.push({
        to: founder.email,
        ...composeConfirmed({
          forWhom: (founder.name || '').split(' ')[0],
          otherName: mentorName, otherRole: 'mentor',
          topic, goal, mins, meetUrl,
          roomUrl: room('founder'), calUrl: calFor('founder'),
          when: localTime(start, founder.tzOff ?? 5.5),
        }),
      });
    }
    if (mentor?.email) {
      out.push({
        to: mentor.email,
        ...composeConfirmed({
          forWhom: (mentor.name || '').split(' ')[0],
          otherName: founderName, otherRole: 'founder',
          topic, goal, mins, meetUrl,
          roomUrl: room('mentor'), calUrl: calFor('mentor'),
          when: localTime(start, mentor.tzOff ?? 0),
        }),
      });
    }
    return out;
  }

  if (kind === 'starting') {
    if (founder?.email) {
      out.push({
        to: founder.email,
        ...composeStarting({
          forWhom: (founder.name || '').split(' ')[0],
          otherName: mentorName, otherRole: 'mentor',
          topic, goal, mins, meetUrl,
          roomUrl: room('founder'),
          when: localTime(start, founder.tzOff ?? 5.5),
        }),
      });
    }
    if (mentor?.email) {
      out.push({
        to: mentor.email,
        ...composeStarting({
          forWhom: (mentor.name || '').split(' ')[0],
          otherName: founderName, otherRole: 'founder',
          topic, goal, mins, meetUrl,
          roomUrl: room('mentor'),
          when: localTime(start, mentor.tzOff ?? 0),
        }),
      });
    }
  }
  return out;
}

/* Exported for the test script, which needs to build a message without a mail
   server in front of it. Nothing in the running product calls these. */
export const __test = { build, dueFor, composeRequest, composeRequested, composeConfirmed, composeStarting, KINDS };

/**
 * Start sweeping.
 *
 * `mentorById` is passed in rather than imported because the verified-mentor
 * registry lives in server.js, and importing it from here would make this
 * module and that one depend on each other.
 */
export function startReminders({ mentorById, onNotify }) {
  const status = mailStatus();

  /* The sweep runs either way now. It used to return here when SMTP was
     unset, which was correct while mail was the only thing it did — and
     became a bug the moment it also filled the bell, because a deploy without
     a mail server is a supported deploy and its founders still deserve to be
     told their meeting was confirmed. Mail is one channel of two; the missing
     one is reported, not fatal. */
  load();
  if (status.on) {
    console.log(`  Meeting mail on — requests, confirmations and a ${LEAD_MINUTES} min `
      + `reminder, via ${status.host}:${status.port}`);
  } else {
    console.log(`  Meeting mail off — ${status.why}`);
    console.log('               In-app notifications still work. Set SMTP_HOST (and SMTP_USER /');
    console.log('               SMTP_PASS) in .env to also send them as email.');
  }

  const run = () => {
    sweep({ mentorById, onNotify }).catch((err) =>
      console.log(`  !! meeting notification sweep failed: ${err.message}`));
  };

  /* A first pass shortly after boot rather than immediately: the Experts
     service is still starting and would answer nothing useful. Not on the
     minute either, so a restart loop cannot line up with the sweep. */
  setTimeout(run, 20_000).unref();
  timer = setInterval(run, SWEEP_MS);
  timer.unref();      // never the reason this process stays alive
}

export function stopReminders() {
  if (timer) clearInterval(timer);
  timer = null;
}
