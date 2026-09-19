/* ─────────────────────────────────────────────────────────────────────────
   The instant-meeting handshake, in both directions.

   The whole risk of making this two-way is that "the mentor" used to mean two
   different things in the same file — the person being asked, and the person
   in the mentorId column — and those came apart the moment a mentor could be
   the one asking. Every check here is about that seam:

     * the recipient can answer and the asker cannot;
     * the asker can withdraw and the recipient cannot;
     * a mentor's invitation is free, whatever the caller passes;
     * each side's inbox contains what it must answer and nothing it sent;
     * a founder's request runs CONFIRM → START on two clocks — a fixed
       two-minute ring, then the window the MENTOR named when they confirmed
       (2, 5 or 10 minutes) — and running out of either ends it.

     node scripts/test-instant.js
   ───────────────────────────────────────────────────────────────────────── */

process.env.VWP_STORE = 'memory';

const instant = await import('../gateway/instant.js');
const store = await import('../gateway/money/store.js');

/* Move a row's clock without waiting for it. */
async function shift(requestId, patch) {
  await store.mutate('instant_requests', { requests: [] }, (st) => ({
    ...st,
    requests: st.requests.map((r) => (r.id === requestId ? { ...r, ...patch } : r)),
  }));
}

const results = [];
const check = (name, pass, note = '') => results.push([pass, name, note]);
const F = 'f1';
const M = 'm1';

const base = {
  founderId: F, founderName: 'Abhishek Jyothi', founderCompany: 'Loomly Ops',
  mentorId: M, mentorName: 'Priya Raman', sessionMins: 30,
};

/* ── a founder asks ─────────────────────────────────────────────────────── */

const { request: ask, replayed } = await instant.create({
  ...base, goal: 'Pricing, quickly', priceInr: 1200,
});

check('a founder-initiated request is created', Boolean(ask.id) && !replayed);
check('it records who asked', ask.initiator === 'founder', ask.initiator);
check('a founder request keeps its price', ask.priceInr === 1200, String(ask.priceInr));

const p = instant.parties(ask);
check('the mentor is the one who must answer',
  p.recipientId === M && p.recipientRole === 'mentor', JSON.stringify(p));
check('the founder is the one who may withdraw', p.askerId === F);

check('it is in the mentor\'s inbox',
  (await instant.incomingFor('mentor', M)).some((r) => r.id === ask.id));
check('it is NOT in the founder\'s inbox — you do not answer your own request',
  (await instant.incomingFor('founder', F)).length === 0);
check('it IS in the founder\'s outgoing',
  (await instant.outgoingFor('founder', F)).some((r) => r.id === ask.id));
check('it is NOT in the mentor\'s outgoing',
  (await instant.outgoingFor('mentor', M)).length === 0);

/* The asker must not be able to answer their own request. */
let forbidden = false;
try { await instant.respond(ask.id, F, 'accepted'); } catch (e) { forbidden = e.code === 'FORBIDDEN'; }
check('the founder cannot accept their own request', forbidden);

/* And a stranger cannot either. */
forbidden = false;
try { await instant.respond(ask.id, 'someone-else', 'accepted'); } catch (e) { forbidden = e.code === 'FORBIDDEN'; }
check('a stranger cannot answer it', forbidden);

/* The recipient can. */
let early = null;
try { await instant.start(ask.id, M); } catch (e) { early = e.code; }
check('the mentor cannot start a meeting they have not confirmed', early === 'NOT_CONFIRMED', String(early));

const answered = await instant.respond(ask.id, M, 'accepted');
check('the mentor can confirm it', answered.request.status === 'accepted', answered.request.status);
check('confirming is not starting', !answered.request.startedAt
  && instant.phaseOf(answered.request) === 'confirmed', instant.phaseOf(answered.request));
check('a confirm that names no window gets the middle one',
  answered.request.startMins === instant.DEFAULT_START_MINS
  && answered.request.startBy - answered.request.confirmedAt === instant.DEFAULT_START_MINS * 60000,
  String(answered.request.startBy - answered.request.confirmedAt));
check('a confirmed request stays in the mentor\'s inbox until it is started',
  (await instant.incomingFor('mentor', M)).some((r) => r.id === ask.id));
check('and in the founder\'s outgoing, so they see "waiting to start"',
  (await instant.outgoingFor('founder', F)).some((r) => r.id === ask.id && r.status === 'accepted'));

const again = await instant.create({ ...base, goal: 'pressed twice' });
check('a second press while confirmed is the same request, not a second purchase',
  again.replayed === true && again.request.id === ask.id, `${again.request.id} vs ${ask.id}`);

let notTheirs = null;
try { await instant.start(ask.id, 'm-other'); } catch (e) { notTheirs = e.code; }
check('only the mentor on the row may start it', notTheirs === 'FORBIDDEN', String(notTheirs));

const started = await instant.start(ask.id, M);
check('the mentor can start it', Boolean(started.request.startedAt) && !started.replayed);
check('and then it is started', instant.phaseOf(started.request) === 'started');
check('a started request leaves the mentor\'s inbox',
  !(await instant.incomingFor('mentor', M)).some((r) => r.id === ask.id));
check('but stays briefly in the asker\'s outgoing, so a reload still finds the Join',
  (await instant.outgoingFor('founder', F)).some((r) => r.id === ask.id && r.startedAt));
const twice = await instant.start(ask.id, M);
check('starting twice is a replay, not an error', twice.replayed === true);
check('a started meeting can no longer be cancelled by the founder',
  (await instant.cancel(ask.id, F))?.status === 'accepted');

/* ── a mentor invites ───────────────────────────────────────────────────── */

/* Different founder, so the live-pair dedupe does not collapse it into the
   request above. */
const G = 'f2';
const { request: invite } = await instant.create({
  ...base, founderId: G, initiator: 'mentor',
  goal: 'Got ten minutes free', priceInr: 5000, expertBookingId: 'bk_1',
});

check('a mentor-initiated invitation is created', Boolean(invite.id));
check('it records who asked', invite.initiator === 'mentor', invite.initiator);
check('a mentor\'s invitation is free whatever the caller passed',
  invite.priceInr === 0, String(invite.priceInr));
check('and carries no payment ticket to refund',
  invite.expertBookingId === null, String(invite.expertBookingId));

const q = instant.parties(invite);
check('the founder is the one who must answer',
  q.recipientId === G && q.recipientRole === 'founder', JSON.stringify(q));
check('the mentor is the one who may withdraw', q.askerId === M);

check('it is in that founder\'s inbox',
  (await instant.incomingFor('founder', G)).some((r) => r.id === invite.id));
check('it is in the mentor\'s outgoing',
  (await instant.outgoingFor('mentor', M)).some((r) => r.id === invite.id));
check('the mentor\'s inbox is still empty — an invitation is not a request',
  (await instant.incomingFor('mentor', M)).length === 0);

forbidden = false;
try { await instant.respond(invite.id, M, 'accepted'); } catch (e) { forbidden = e.code === 'FORBIDDEN'; }
check('the mentor cannot accept their own invitation', forbidden);

check('the invited founder can decline it',
  (await instant.respond(invite.id, G, 'declined')).request.status === 'declined');

/* A mentor's own (older) invitation has no Start step: yes is the start. */
const G2 = 'f2b';
const { request: invite2 } = await instant.create({ ...base, founderId: G2, initiator: 'mentor' });
check('a mentor invitation rings for the old three minutes',
  invite2.expiresAt - invite2.createdAt === instant.TTL_MS && invite2.startMins === null);
const yes2 = await instant.respond(invite2.id, G2, 'accepted');
check('and the founder saying yes starts it at once',
  Boolean(yes2.request.startedAt) && instant.phaseOf(yes2.request) === 'started');

/* ── withdrawing ────────────────────────────────────────────────────────── */

const H = 'f3';
const { request: pending } = await instant.create({ ...base, founderId: H, initiator: 'mentor' });

check('the recipient cannot withdraw an invitation addressed to them',
  (await instant.cancel(pending.id, H)) === null);
const withdrawn = await instant.cancel(pending.id, M);
check('the mentor who sent it can withdraw it',
  withdrawn?.status === 'cancelled', withdrawn?.status);

/* ── one live request per pair, whoever pressed first ───────────────────── */

const J = 'f4';
const first = await instant.create({ ...base, founderId: J, goal: 'me first' });
const second = await instant.create({ ...base, founderId: J, initiator: 'mentor', goal: 'no, me' });

check('a simultaneous press from the other side joins the existing request',
  second.replayed === true && second.request.id === first.request.id,
  `${first.request.id} vs ${second.request.id}`);
check('and the direction stays with whoever asked first',
  second.request.initiator === 'founder', second.request.initiator);
check('so there is exactly one thing to answer',
  (await instant.incomingFor('mentor', M)).filter((r) => r.founderId === J).length === 1);

/* ── the mentor's start window ───────────────────────────────────────────
   The founder used to choose how long the mentor had to confirm, which asked
   them to guess at somebody else's next ten minutes. The ring is a fixed two
   minutes now, and the number anybody chooses is the MENTOR's answer to "how
   soon can you be in the room", carried on the confirm. */

check('2, 5 and 10 minutes are the start windows', JSON.stringify(instant.START_WINDOWS) === '[2,5,10]');
check('a window is read from a string too', instant.startWindow('10') === 10);
check('anything else is not a window', instant.startWindow(7) === null && instant.startWindow('') === null);

const two = await instant.create({ ...base, founderId: 'w2' });
check('every founder request rings for the same two minutes',
  two.request.expiresAt - two.request.createdAt === instant.RING_MS,
  String(two.request.expiresAt - two.request.createdAt));
check('and carries no window until the mentor names one',
  two.request.startMins === null && two.request.startBy === null,
  String(two.request.startMins));

const ten = await instant.create({ ...base, founderId: 'w10' });
const tenOk = await instant.respond(ten.request.id, M, 'accepted', { startMins: 10 });
check('a mentor who says ten minutes is held to ten minutes',
  tenOk.request.startMins === 10
  && tenOk.request.startBy - tenOk.request.confirmedAt === 10 * 60000,
  String(tenOk.request.startBy - tenOk.request.confirmedAt));

const odd = await instant.create({ ...base, founderId: 'w7' });
const oddOk = await instant.respond(odd.request.id, M, 'accepted', { startMins: 7 });
check('an invalid window falls back to the default in the store (the route refuses it first)',
  oddOk.request.startMins === instant.DEFAULT_START_MINS, String(oddOk.request.startMins));

check('one place answers "which window is this row on"',
  instant.startMinsOf(tenOk.request) === 10
  && instant.startMinsOf({}) === instant.DEFAULT_START_MINS);
check('and it reads a row from when the founder chose off confirmMins',
  instant.startMinsOf({ confirmMins: 2 }) === 2);

/* Confirmed, then the founder gives up. */
const fGive = await instant.cancel(ten.request.id, 'w10');
check('the founder may cancel a confirmed meeting that has not started',
  fGive?.status === 'cancelled', fGive?.status);
let gone = null;
try { await instant.start(ten.request.id, M); } catch (e) { gone = e.code; }
check('and the mentor can then no longer start it', gone === 'NOT_CONFIRMED', String(gone));

/* Confirmed, then the mentor cannot make it. */
check('there is nothing to withdraw before a confirm',
  (await instant.withdraw(two.request.id, M)) === null);
await instant.respond(two.request.id, M, 'accepted', { startMins: 2 });
check('a stranger cannot withdraw it', (await instant.withdraw(two.request.id, 'm-other')) === null);
const backedOut = await instant.withdraw(two.request.id, M);
check('the mentor may withdraw a confirmed meeting',
  backedOut?.status === 'cancelled' && backedOut?.endReason === 'withdrawn', JSON.stringify(backedOut));

/* Confirmed, never started. */
const late = await instant.create({ ...base, founderId: 'late' });
await instant.respond(late.request.id, M, 'accepted');
await shift(late.request.id, { startBy: Date.now() - 1 });
const tooLate = await instant.start(late.request.id, M);
check('starting after the start window expires the request instead',
  tooLate.tooLate === true && tooLate.request.status === 'expired'
  && tooLate.request.endReason === 'not_started', JSON.stringify(tooLate.request?.status));

const idle = await instant.create({ ...base, founderId: 'idle' });
await instant.respond(idle.request.id, M, 'accepted');
await shift(idle.request.id, { startBy: Date.now() - 1 });
const swept = await instant.sweep();
check('the sweep expires a confirmed meeting nobody started',
  swept.some((r) => r.id === idle.request.id && r.endReason === 'not_started'),
  JSON.stringify(swept.map((r) => [r.id, r.endReason])));
check('and it leaves the mentor\'s inbox',
  !(await instant.incomingFor('mentor', M)).some((r) => r.id === idle.request.id));

const unanswered = await instant.create({ ...base, founderId: 'quiet' });
await shift(unanswered.request.id, { expiresAt: Date.now() - 1 });
const swept2 = await instant.sweep();
check('the sweep expires a request nobody confirmed',
  swept2.some((r) => r.id === unanswered.request.id && r.endReason === 'unanswered'));
const tooLateConfirm = await instant.respond(unanswered.request.id, M, 'accepted');
check('and a confirm after that is not a confirm', tooLateConfirm.request.status === 'expired');

/* The platform closing whatever is open (a suspension). */
const pend = await instant.create({ ...base, founderId: 'sus1' });
const conf = await instant.create({ ...base, founderId: 'sus2' });
await instant.respond(conf.request.id, M, 'accepted');
const c1 = await instant.close(pend.request.id, 'suspended');
const c2 = await instant.close(conf.request.id, 'suspended');
check('closing a waiting request declines it', c1?.status === 'declined' && c1?.endReason === 'suspended');
check('closing a confirmed one cancels it', c2?.status === 'cancelled' && c2?.endReason === 'suspended');
check('closing something already closed does nothing', (await instant.close(c1.id)) === null);

/* ── expiry ─────────────────────────────────────────────────────────────── */

check('a live request is live', instant.live(first.request));
check('an expired one is not',
  !instant.live({ ...first.request, expiresAt: Date.now() - 1 }));

/* ── legacy rows ────────────────────────────────────────────────────────── */

/* Rows written before `initiator` existed were founder-initiated by
   definition — that was the only kind there was. Reading one as anything else
   would let a mentor answer a request they had sent. */
const legacy = { founderId: 'old-f', mentorId: 'old-m', status: 'pending', expiresAt: Date.now() + 60000 };
const lp = instant.parties(legacy);
check('a row with no initiator is read as founder-initiated',
  lp.initiator === 'founder' && lp.recipientId === 'old-m' && lp.askerId === 'old-f',
  JSON.stringify(lp));

/* ── report ─────────────────────────────────────────────────────────────── */

let bad = 0;
for (const [pass, name, note] of results) {
  if (!pass) bad += 1;
  console.log(`${pass ? '  ok  ' : '  FAIL'} ${name}${note && !pass ? `   → ${note}` : ''}`);
}
console.log(`\n${results.length - bad}/${results.length} checks passed`);
process.exit(bad ? 1 : 0);
