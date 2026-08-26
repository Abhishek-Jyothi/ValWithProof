/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — does Google Meet actually work on this deploy?

     node scripts/google-doctor.js

   Every other way of answering that question is a guess. Google's own
   documentation does not state which account types may call spaces.create, so
   "will it work on my personal Gmail" cannot be looked up — it can only be
   asked, of Google, with your credentials. That is all this does.

   It checks the chain in the order it fails in real life, and stops at the
   first broken link rather than reporting six symptoms of one cause:

     1. the three environment variables
     2. a Google account connected, with a refresh token that still works
     3. an access token Google will actually mint
     4. a real meeting room, created and reported back

   Step 4 creates ONE throwaway room. It is a real Google Meet space on the
   connected account and nobody is in it. Safe to leave; safe to delete.

   Run it after setup, after any change to the OAuth consent screen, and first
   whenever a founder reports that Start Instant Meeting is failing.
   ───────────────────────────────────────────────────────────────────────── */

import { GOOGLE, DATA_DIR } from '../gateway/config.js';
import * as oauth from '../gateway/google/oauth.js';
import { preflight, PROVIDERS } from '../gateway/google/meet.js';

const g = (t) => `\x1b[32m${t}\x1b[0m`;
const r = (t) => `\x1b[31m${t}\x1b[0m`;
const y = (t) => `\x1b[33m${t}\x1b[0m`;
const dim = (t) => `\x1b[2m${t}\x1b[0m`;
const b = (t) => `\x1b[1m${t}\x1b[0m`;

const ok = (m, extra = '') => console.log(`  ${g('✓')} ${m}${extra ? dim('  ' + extra) : ''}`);
const bad = (m, extra = '') => console.log(`  ${r('✗')} ${m}${extra ? '\n      ' + dim(extra) : ''}`);
const warn = (m) => console.log(`  ${y('!')} ${m}`);

console.log(`\n${b('ValWithProof — Google Meet preflight')}\n`);
console.log(dim(`  data dir: ${DATA_DIR}\n`));

/* ── 1. configuration ───────────────────────────────────────────────────── */

console.log(b('1. Environment'));
if (!GOOGLE.configured) {
  bad(`missing: ${GOOGLE.missing.join(', ')}`);
  console.log(`
  Set all three, then run this again. docs/GOOGLE-MEET.md has the
  click-by-click for the Google Cloud side.

    GOOGLE_CLIENT_ID=...apps.googleusercontent.com
    GOOGLE_CLIENT_SECRET=GOCSPX-...
    GOOGLE_REDIRECT_URI=https://your-domain/api/google/callback
`);
  process.exit(1);
}
ok('all three variables are set');
/* The id is not a secret — it is in every consent URL. The secret is never
   printed, not even partially: a prefix is enough to confirm a leak. */
ok('client id', GOOGLE.clientId.slice(0, 24) + '…');
ok('redirect uri', GOOGLE.redirectUri);
console.log(dim('      this must match a redirect URI registered on the OAuth client, exactly'));

/* ── 2. the connected account ───────────────────────────────────────────── */

console.log(`\n${b('2. Connected account')}`);
const status = await oauth.status();
if (!status.connected) {
  bad('no Google account is connected');
  const origin = GOOGLE.redirectUri.split('/api/google/callback')[0];
  console.log(`
  Start the gateway, sign in to /admin, and connect one:

    ${origin}/api/google/connect
`);
  process.exit(1);
}
ok('connected', status.account || '(email unknown)');
if (status.connectedAt) ok('connected at', new Date(status.connectedAt).toISOString());
if (status.provider) ok('last working provider', status.provider);

/* ── 3. tokens ──────────────────────────────────────────────────────────── */

console.log(`\n${b('3. Access token')}`);
try {
  const token = await oauth.accessToken();
  ok('Google issued an access token', `${token.length} chars, not shown`);
} catch (err) {
  bad(`${err.code ?? 'ERROR'} — ${err.message}`, err.detail);
  if (err.code === 'RECONNECT_REQUIRED') {
    console.log(`
  The most common cause is an OAuth consent screen still in ${y('Testing')}.
  Refresh tokens issued to a Testing app expire after 7 days. Publishing the
  app stops that — it stays unverified, which is fine, because only one
  account (yours) ever consents.
`);
  }
  process.exit(1);
}

/* ── 4. a real room ─────────────────────────────────────────────────────── */

console.log(`\n${b('4. Creating a real meeting room')}`);
console.log(dim(`      trying: ${PROVIDERS.join(' then ')}`));
const out = await preflight();

for (const t of out.tried) {
  if (t.ok) ok(`${t.provider} — Google issued a room`);
  else bad(`${t.provider} — ${t.code}`, t.detail);
}

if (!out.ok) {
  console.log(`\n  ${r('Google would not create a room on this account.')}\n`);
  console.log(`  If the Meet API failed with FORBIDDEN and the Calendar fallback also
  failed, check in the Google Cloud console that BOTH are enabled:

    Google Meet API        https://console.cloud.google.com/apis/library/meet.googleapis.com
    Google Calendar API    https://console.cloud.google.com/apis/library/calendar-json.googleapis.com

  and that your account is listed as a test user on the OAuth consent screen
  if the app is in Testing.
`);
  process.exit(1);
}

console.log(`
  ${g('Instant meetings will work on this deploy.')}

  provider   ${b(out.provider)}${out.provider === 'calendar'
    ? dim('   (the Meet API declined this account; the Calendar path is in use)')
    : ''}
  space      ${out.spaceId}
  room       ${b(out.meetUrl)}

  That room is real and empty. Open it to confirm, then forget about it.
  ValWithProof will now create one of these per founder–mentor session, once.
`);
