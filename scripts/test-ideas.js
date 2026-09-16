/* ─────────────────────────────────────────────────────────────────────────
   Ideas, over the wire: history, consent, views, offers.

   The thing this suite is really guarding is the consent rule. An idea is the
   most private text in this product and the whole feature rests on one
   sentence — a mentor sees an idea only if the founder turned that idea on —
   so the tests that matter here are the ones that try to get at an idea
   without it: browsing as a founder, opening somebody else's switch, reading
   a withdrawn idea, counting a view on a closed one.

   Run:  node scripts/test-ideas.js      (with a gateway up on :8080)
   ───────────────────────────────────────────────────────────────────────── */

const BASE = process.env.BASE || 'http://127.0.0.1:8080';
let pass = 0, fail = 0;
const ok = (t, c, d = '') => { c ? (pass++, console.log(`  OK   ${t}`)) : (fail++, console.log(`  FAIL ${t}   ${d}`)); };
const head = (t) => console.log(`\n== ${t} ==`);

/* One jar per person here — these are different people, unlike the role test
   next door, where the point is that they are not. */
const jars = new Map();
async function call(who, from, method, path, body) {
  const jar = jars.get(who) ?? new Map();
  const cookie = [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
  const res = await fetch(BASE + path, {
    method,
    headers: {
      ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
      ...(cookie ? { cookie } : {}),
      referer: BASE + from,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: 'manual',
  });
  for (const c of res.headers.getSetCookie?.() ?? []) {
    const [n, ...r] = c.split(';')[0].split('=');
    const v = r.join('=');
    if (v === '') jar.delete(n); else jar.set(n, v);
  }
  jars.set(who, jar);
  const text = await res.text();
  let data = null; if (text) { try { data = JSON.parse(text); } catch { data = text; } }
  return { status: res.status, data };
}

const stamp = Math.random().toString(36).slice(2, 8);
const IDEA_A = 'A marketplace where independent vets do video consultations for pet owners, with payments '
  + 'and a shared medical history for every animal.';
const IDEA_B = 'Warehouse robots that reshelve returns overnight in mid-size fulfilment centres, sold to '
  + 'third-party logistics operators rather than to retailers.';

head('SETUP');
const fr = await call('f', '/founder', 'POST', '/api/auth/founder/register',
  { name: 'Idea Founder', email: `if.${stamp}@example.com`, password: 'founder-pass-1' });
const founderId = fr.data?.founder?.founderId;
ok('founder registered', fr.status === 201 && Boolean(founderId), `status ${fr.status}`);
const fdoc = await call('f', '/founder', 'GET', '/api/terms?role=founder');
if (fdoc.data?.terms?.version) await call('f', '/founder', 'POST', '/api/terms/accept', { version: fdoc.data.terms.version });

async function makeMentor(who, name) {
  const email = `im.${who}.${stamp}@example.com`;
  const reg = await call(who, '/mentor', 'POST', '/api/auth/mentor/register', {
    name, email, password: 'mentor-pass-1', occupation: 'ex-VP', company: 'Co', band: '10-14 yrs',
    expertise: ['Ops'], domains: ['SaaS'], priceMode: 'free', sessionPriceInr: 0, sessionMins: 30,
  });
  const id = reg.data?.mentor?.id;
  await call('a', '/admin', 'POST', '/api/auth/admin/login', {
    user: process.env.VWP_ADMIN_USER || '000001',
    password: process.env.VWP_ADMIN_PASSWORD || process.env.VWP_ADMIN_PASS || '15081947',
  });
  await call('a', '/admin', 'PATCH', `/api/mentors/${id}`, {
    status: 'active', idVerified: true, linkedinVerified: true, companyVerified: true,
    priceMode: 'free', sessionPriceInr: 0, meetLink: 'https://meet.google.com/abc-defg-hij',
  });
  await call(who, '/mentor', 'POST', '/api/auth/mentor/login', { email, password: 'mentor-pass-1' });
  const d = await call(who, '/mentor', 'GET', '/api/terms?role=mentor');
  if (d.data?.terms?.version) await call(who, '/mentor', 'POST', '/api/terms/accept', { version: d.data.terms.version });
  /* And the Mentor Confidentiality Agreement, which the console asks for
     next — founder ideas are only readable under it (gateway/security.js). */
  await call(who, '/mentor', 'POST', '/api/security/nda/sign', {});
  return id;
}
const m1 = await makeMentor('m1', 'First Mentor');
const m2 = await makeMentor('m2', 'Second Mentor');
ok('two verified mentors', Boolean(m1 && m2), `${m1} ${m2}`);

head('HISTORY — an idea belongs to a founder and is kept');
await call('f', '/app', 'POST', '/api/idea', { idea: IDEA_A });
const got = await call('f', '/app', 'GET', '/api/idea');
ok('the idea comes back', got.data?.idea === IDEA_A, JSON.stringify(got.data).slice(0, 120));

await call('f', '/app', 'POST', '/api/idea', { idea: IDEA_A + ' Launching in Bengaluru first.' });
let list = await call('f', '/app', 'GET', '/api/ideas');
ok('a reworded idea edits, it does not duplicate', list.data?.ideas?.length === 1,
  `${list.data?.ideas?.length} rows`);

await call('f', '/app', 'POST', '/api/idea', { idea: IDEA_B });
list = await call('f', '/app', 'GET', '/api/ideas');
ok('a different idea is a new row', list.data?.ideas?.length === 2, `${list.data?.ideas?.length} rows`);
ok('newest first', list.data?.ideas?.[0]?.text === IDEA_B);
ok('it has a title of its own', Boolean(list.data?.ideas?.[0]?.title?.length > 8),
  JSON.stringify(list.data?.ideas?.[0]?.title));

const ideaA = list.data.ideas.find((i) => i.text.startsWith('A marketplace'));
const ideaB = list.data.ideas.find((i) => i.text.startsWith('Warehouse'));
ok('nothing is open by default',
  list.data.ideas.every((i) => i.open === false), JSON.stringify(list.data.ideas.map((i) => i.open)));

head('CONSENT — nothing is readable until the founder says so');
let browse = await call('m1', '/mentor', 'GET', '/api/ideas/browse');
ok('a mentor browsing sees nothing yet', browse.status === 200 && browse.data.ideas.length === 0,
  `${browse.data?.ideas?.length} ideas`);

const asFounder = await call('f', '/app', 'GET', '/api/ideas/browse');
ok('a founder cannot browse the directory', asFounder.status === 403, `status ${asFounder.status}`);

const stealth = await call('m1', '/mentor', 'PATCH', `/api/ideas/${ideaA.id}`, { open: true });
ok('a mentor cannot open somebody else\'s idea', stealth.status === 403, `status ${stealth.status}`);

const opened = await call('f', '/app', 'PATCH', `/api/ideas/${ideaA.id}`, { open: true });
ok('the founder opens one idea', opened.status === 200 && opened.data.idea.open === true, `status ${opened.status}`);

browse = await call('m1', '/mentor', 'GET', '/api/ideas/browse');
ok('exactly the opened one is visible',
  browse.data.ideas.length === 1 && browse.data.ideas[0].id === ideaA.id,
  JSON.stringify(browse.data.ideas.map((i) => i.id)));
ok('the founder behind it comes with it', Boolean(browse.data.ideas[0].founder?.name),
  JSON.stringify(browse.data.ideas[0].founder).slice(0, 120));
ok('and not their email address',
  !JSON.stringify(browse.data.ideas[0]).includes('@example.com'),
  JSON.stringify(browse.data.ideas[0]).slice(0, 200));
ok('the view count is not shown to mentors',
  browse.data.ideas[0].views === undefined, JSON.stringify(browse.data.ideas[0]).slice(0, 200));

head('VIEWS — counted as people, not as page loads');
await call('m1', '/mentor', 'POST', `/api/ideas/${ideaA.id}/view`);
await call('m1', '/mentor', 'POST', `/api/ideas/${ideaA.id}/view`);
await call('m1', '/mentor', 'POST', `/api/ideas/${ideaA.id}/view`);
list = await call('f', '/app', 'GET', '/api/ideas');
ok('one mentor reading three times is one view',
  list.data.ideas.find((i) => i.id === ideaA.id)?.views === 1,
  `${list.data.ideas.find((i) => i.id === ideaA.id)?.views}`);

await call('m2', '/mentor', 'POST', `/api/ideas/${ideaA.id}/view`);
list = await call('f', '/app', 'GET', '/api/ideas');
ok('a second mentor is a second view',
  list.data.ideas.find((i) => i.id === ideaA.id)?.views === 2,
  `${list.data.ideas.find((i) => i.id === ideaA.id)?.views}`);

const viewClosed = await call('m2', '/mentor', 'POST', `/api/ideas/${ideaB.id}/view`);
list = await call('f', '/app', 'GET', '/api/ideas');
ok('a closed idea records no views',
  list.data.ideas.find((i) => i.id === ideaB.id)?.views === 0,
  `status ${viewClosed.status}, views ${list.data.ideas.find((i) => i.id === ideaB.id)?.views}`);

head('OFFERS — a mentor offers, the founder answers');
const off = await call('m1', '/mentor', 'POST', `/api/ideas/${ideaA.id}/offer`,
  { note: 'I ran a two-sided vet marketplace for three years. Happy to talk pricing.' });
const offerId = off.data?.offer?.id;
ok('the offer is made', off.status === 201 && Boolean(offerId), `status ${off.status}`);
ok('it is free', off.data?.offer?.status === 'open' && !('priceInr' in (off.data.offer || {})));

const again = await call('m1', '/mentor', 'POST', `/api/ideas/${ideaA.id}/offer`, {});
ok('a second press is the same offer', again.data?.replayed === true && again.data?.offer?.id === offerId,
  JSON.stringify(again.data).slice(0, 120));

const closedOffer = await call('m2', '/mentor', 'POST', `/api/ideas/${ideaB.id}/offer`, {});
ok('nobody can offer on a closed idea', closedOffer.status === 404, `status ${closedOffer.status}`);

list = await call('f', '/app', 'GET', '/api/ideas');
ok('the founder sees it against that idea',
  (list.data.offers || []).some((o) => o.id === offerId && o.ideaId === ideaA.id),
  JSON.stringify(list.data.offers).slice(0, 200));

const wrongHands = await call('m2', '/mentor', 'POST', `/api/offers/${offerId}/accept`);
ok('a mentor cannot accept an offer', wrongHands.status === 403, `status ${wrongHands.status}`);

const acc = await call('f', '/app', 'POST', `/api/offers/${offerId}/accept`);
const meetingId = acc.data?.meetingId;
ok('the founder accepts', acc.status === 200 && Boolean(meetingId), JSON.stringify(acc.data).slice(0, 160));

const joinF = await call('f', '/f/experts', 'POST', `/api/meetings/${meetingId}/join`);
ok('the room opens for the founder', joinF.status === 200 && Boolean(joinF.data?.meeting?.joinUrl),
  `status ${joinF.status}`);
const joinM = await call('m1', '/mentor', 'POST', `/api/meetings/${meetingId}/join`);
ok('and for the mentor, the same room',
  joinM.status === 200 && joinM.data?.meeting?.joinUrl === joinF.data?.meeting?.joinUrl,
  `status ${joinM.status}`);
const joinOther = await call('m2', '/mentor', 'POST', `/api/meetings/${meetingId}/join`);
ok('and for nobody else', joinOther.status === 403, `status ${joinOther.status}`);

const twice = await call('f', '/app', 'POST', `/api/offers/${offerId}/accept`);
ok('accepting twice is accepting once', twice.status === 200 && twice.data?.meetingId === meetingId,
  JSON.stringify(twice.data).slice(0, 120));

head('WITHDRAWING — the founder can close an idea again');
await call('f', '/app', 'PATCH', `/api/ideas/${ideaA.id}`, { open: false });
browse = await call('m1', '/mentor', 'GET', '/api/ideas/browse');
ok('a closed idea leaves the directory', browse.data.ideas.length === 0,
  JSON.stringify(browse.data.ideas.map((i) => i.id)));

console.log(`\n  ${pass} passed, ${fail} failed\n`);
process.exit(fail ? 1 : 0);
