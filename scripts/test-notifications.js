/* ─────────────────────────────────────────────────────────────────────────
   The notification feed: dedupe, unread accounting, and the trim.

   Runs against the in-memory store driver, so it touches no files and needs
   no gateway. The three things worth proving are the three that are easy to
   get subtly wrong and impossible to notice in a demo:

     * a deduped repeat REPLACES its predecessor and comes back unread, so a
       second message in a read thread is a thing to look at again;
     * the per-person cap sacrifices READ rows first, so a burst of chatter
       cannot push an unanswered meeting request off the end of the list;
     * every query is scoped by role AND id, so two people with the same
       underlying id in different roles never see each other's feed.

     node scripts/test-notifications.js
   ───────────────────────────────────────────────────────────────────────── */

process.env.VWP_STORE = 'memory';

const n = await import('../gateway/notifications.js');

const results = [];
const check = (name, pass, note = '') => results.push([pass, name, note]);

const FOUNDER = ['founder', 'f1'];
const MENTOR = ['mentor', 'm1'];

/* ── one notification ───────────────────────────────────────────────────── */

const first = await n.push({
  role: 'founder', sub: 'f1', kind: 'instant-invite',
  title: 'Priya wants to meet now', body: '30 minutes, starting immediately',
  href: '/app/meetings', meta: { requestId: 'ir_1' },
});

check('a notification comes back with an id', Boolean(first.id), first.id);
check('an instant invite rings', first.ring === true);
check('it carries an icon name, not a glyph',
  first.icon === 'bolt' && !/[\u{1F300}-\u{1FAFF}]/u.test(first.icon), first.icon);
check('it starts unread', first.read === false);
check('it knows where it goes', first.href === '/app/meetings');

check('a message does not ring',
  (await n.push({ role: 'founder', sub: 'f1', kind: 'message', title: 'Priya sent a message' })).ring === false);

let feed = await n.feedFor(...FOUNDER);
check('both are in the feed', feed.items.length === 2, String(feed.items.length));
check('newest first', feed.items[0].kind === 'message', feed.items[0].kind);
check('unread counts both', feed.unread === 2, String(feed.unread));

/* ── the other person sees none of it ───────────────────────────────────── */

check('a mentor sees nothing addressed to a founder',
  (await n.feedFor(...MENTOR)).items.length === 0);

/* The same id in two roles is two different people. A founder and a mentor
   whose ids happened to collide must not share an inbox. */
await n.push({ role: 'mentor', sub: 'f1', kind: 'booking-requested', title: 'For the mentor' });
const collide = await n.feedFor('founder', 'f1');
check('role scopes the feed as much as the id',
  !collide.items.some((x) => x.title === 'For the mentor'), String(collide.items.length));

/* ── dedupe ─────────────────────────────────────────────────────────────── */

await n.markRead('founder', 'f1', 'all');
check('mark-all clears the count', (await n.unreadCount(...FOUNDER)) === 0);

const a = await n.push({
  role: 'founder', sub: 'f1', kind: 'message',
  title: 'Priya sent a message', body: 'first', dedupeKey: 'thread:t1',
});
const b = await n.push({
  role: 'founder', sub: 'f1', kind: 'message',
  title: 'Priya sent a message', body: 'second', dedupeKey: 'thread:t1',
});

feed = await n.feedFor(...FOUNDER);
const threadRows = feed.items.filter((x) => x.dedupeKey === 'thread:t1');
check('a deduped repeat replaces rather than piles up',
  threadRows.length === 1, String(threadRows.length));
check('the newest wording wins', threadRows[0]?.body === 'second', threadRows[0]?.body);
check('the row keeps its identity across the replace', a.id === b.id, `${a.id} vs ${b.id}`);
check('a new event under a read key becomes unread again',
  threadRows[0]?.read === false);
check('and the count reflects exactly one unread conversation',
  feed.unread === 1, String(feed.unread));

/* ── the cap ────────────────────────────────────────────────────────────── */

await n.clearFor(...FOUNDER);

/* One thing that must survive: an unanswered meeting request. */
const precious = await n.push({
  role: 'founder', sub: 'f1', kind: 'instant-invite', title: 'ANSWER ME',
});

/* Then a flood of read chatter, more than the cap. */
for (let i = 0; i < 80; i++) {
  await n.push({ role: 'founder', sub: 'f1', kind: 'message', title: `chatter ${i}` });
  await n.markRead('founder', 'f1', [(await n.listFor('founder', 'f1', { limit: 1 }))[0].id]);
}

/* An explicit limit, because feedFor's default window is 40 and this is a
   question about the STORE rather than about one screenful of it. Reading the
   default and calling it "everything" is how the first version of this test
   reported a bug that was not there. */
feed = await n.feedFor('founder', 'f1', { limit: 200 });
check('the cap is enforced', feed.items.length <= 60, String(feed.items.length));
check('the unread request survived the flood',
  feed.items.some((x) => x.title === 'ANSWER ME'),
  feed.items.map((x) => x.title).slice(-3).join(' | '));
check('and it is still unread', feed.unread === 1, String(feed.unread));

/* Order has to be total, not merely mostly-right: a burst of pushes shares a
   millisecond, and the trim decides what to delete by walking from the oldest
   end. Every row strictly after the one before it, by (at, seq). */
const ordered = feed.items.every((row, i) => i === 0
  || feed.items[i - 1].at > row.at
  || (feed.items[i - 1].at === row.at && feed.items[i - 1].seq > row.seq));
check('the feed is in a total order, not just sorted by clock', ordered,
  `${new Set(feed.items.map((x) => x.at)).size} distinct timestamps across ${feed.items.length} rows`);

/* ── marking one read ───────────────────────────────────────────────────── */

const before = await n.unreadCount(...FOUNDER);
const target = feed.items.find((x) => x.title === 'ANSWER ME');
const out = await n.markRead('founder', 'f1', [target.id]);
check('marking one read moves the count by one',
  out.unread === before - 1, `${before} → ${out.unread}`);

/* Somebody else's id marks nothing. */
const sneak = await n.markRead('founder', 'someone-else', [target.id]);
check('a stranger cannot mark your row read', sneak.marked === 0, String(sneak.marked));

/* ── since ──────────────────────────────────────────────────────────────── */

const t = Date.now();
await new Promise((r) => setTimeout(r, 5));
await n.push({ role: 'founder', sub: 'f1', kind: 'booking-confirmed', title: 'after the mark' });
const recent = await n.listFor('founder', 'f1', { since: t });
check('since returns only what arrived after it',
  recent.length === 1 && recent[0].title === 'after the mark',
  `${recent.length} row(s)`);

/* ── refusals ───────────────────────────────────────────────────────────── */

let threw = false;
try { await n.push({ kind: 'message', title: 'nobody' }); } catch { threw = true; }
check('a notification with no addressee is refused', threw);

/* ── report ─────────────────────────────────────────────────────────────── */

let bad = 0;
for (const [pass, name, note] of results) {
  if (!pass) bad += 1;
  console.log(`${pass ? '  ok  ' : '  FAIL'} ${name}${note && !pass ? `   → ${note}` : ''}`);
}
console.log(`\n${results.length - bad}/${results.length} checks passed`);
process.exit(bad ? 1 : 0);
