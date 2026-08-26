/* ─────────────────────────────────────────────────────────────────────────
   The instant-meeting handshake, in both directions.

   The whole risk of making this two-way is that "the mentor" used to mean two
   different things in the same file — the person being asked, and the person
   in the mentorId column — and those came apart the moment a mentor could be
   the one asking. Every check here is about that seam:

     * the recipient can answer and the asker cannot;
     * the asker can withdraw and the recipient cannot;
     * a mentor's invitation is free, whatever the caller passes;
     * each side's inbox contains what it must answer and nothing it sent.

     node scripts/test-instant.js
   ───────────────────────────────────────────────────────────────────────── */

process.env.VWP_STORE = 'memory';

const instant = await import('../gateway/instant.js');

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
const answered = await instant.respond(ask.id, M, 'accepted');
check('the mentor can accept it', answered.request.status === 'accepted', answered.request.status);
check('an answered request leaves the mentor\'s inbox',
  (await instant.incomingFor('mentor', M)).length === 0);
check('but stays briefly in the asker\'s outgoing, so they see the outcome',
  (await instant.outgoingFor('founder', F)).some((r) => r.id === ask.id && r.status === 'accepted'));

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
