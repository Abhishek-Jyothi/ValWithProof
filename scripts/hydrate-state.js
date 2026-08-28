/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — restore DATA_DIR before the gateway reads it.

   Runs ahead of `node gateway/server.js`, as its own process, because that is
   the only place an await can happen before auth.js reads credentials.json
   synchronously at import time. See gateway/state-sync.js.

       node scripts/hydrate-state.js && exec node gateway/server.js

   Exits non-zero if Supabase is configured and unreachable. That is the point
   of the `&&`: a gateway that boots on an empty DATA_DIR looks like a product
   that has lost every account, and would then push that emptiness over the
   good copy the moment somebody signs up. Refusing to start is recoverable.
   Starting is not.
   ───────────────────────────────────────────────────────────────────────── */

import { requested, configured, pull, whatIsMissing, TRACKED } from '../gateway/state-sync.js';

const say = (...a) => console.log(' ', ...a);

if (!requested()) {
  say('state-sync   off (VWP_STATE_SYNC is not "on") — DATA_DIR is whatever is on this filesystem.');
  process.exit(0);
}

/* Asked for and not usable is a misconfiguration, not a quiet fallback: the
   whole reason this exists is that the filesystem does not survive, and a
   deploy that starts anyway believes it is saving accounts and is not. */
if (!configured()) {
  console.log('');
  console.log('  ─────────────────────────────────────────────');
  console.log('  REFUSING TO START.');
  console.log('');
  console.log('  VWP_STATE_SYNC=on, but ' + whatIsMissing().join(' and ') + ' is not set.');
  console.log('  Nothing would be saved, and the first restart would take every');
  console.log('  account with it.');
  console.log('  ─────────────────────────────────────────────');
  console.log('');
  process.exit(1);
}

try {
  const restored = await pull();
  if (restored.length) say(`state-sync   restored ${restored.join(', ')} from Supabase`);
  else say('state-sync   nothing stored yet — first boot of this install');
  process.exit(0);
} catch (err) {
  console.log('');
  console.log('  ─────────────────────────────────────────────');
  console.log('  REFUSING TO START.');
  console.log('');
  console.log('  Supabase is configured as the home of the accounts, and it');
  console.log('  could not be read:');
  console.log('');
  console.log(`      ${err.message}`);
  console.log('');
  console.log('  Starting anyway would come up with an empty DATA_DIR — which');
  console.log('  looks exactly like every account having been deleted, and the');
  console.log(`  first write would push that over the good copy of ${Object.keys(TRACKED).join(' and ')}.`);
  console.log('');
  console.log('  Check SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY, and that the');
  console.log('  migration in supabase/migrations/0001_vwp_store.sql has been run.');
  console.log('  VWP_STATE_SYNC=off starts without it, and keeps nothing.');
  console.log('  ─────────────────────────────────────────────');
  console.log('');
  process.exit(1);
}
