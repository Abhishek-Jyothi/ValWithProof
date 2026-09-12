/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — the pre-deploy check.

   Everything that is fine on a laptop and wrong on a server, asked once,
   before the deploy rather than after it.

   This is deliberately not a test suite. `npm run verify` checks the feature
   engines are unmodified and the engines have their own tests; this asks the
   questions that only have an answer once you know where the thing is going —
   who the administrator is, whether the data directory survives a restart,
   whether secrets are about to be committed, whether the reset link is still
   being echoed back over the network.

   Every finding is one of three things and says which:

     BLOCK   deploying with this is a security or data-loss problem
     WARN    it will work; you probably do not want it
     NOTE    a fact worth knowing about this configuration

   Exits non-zero on any BLOCK, so it can sit in front of a deploy step.

     node scripts/preflight.js            check the current environment
     node scripts/preflight.js --prod     check it as if NODE_ENV=production
   ───────────────────────────────────────────────────────────────────────── */

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const argv = new Set(process.argv.slice(2));

/* Read .env the same way gateway/config.js does, so this checks what the
   server will actually see rather than what the shell happens to export. */
function envFromFile() {
  const file = join(ROOT, '.env');
  const out = {};
  if (!existsSync(file)) return out;
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq < 1) continue;
    out[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
  }
  return out;
}

const fileEnv = envFromFile();
/* A real environment variable wins over .env, exactly as the gateway resolves
   it — otherwise this would pass on a value the server is going to ignore. */
const env = (k) => process.env[k] ?? fileEnv[k];
const PROD = argv.has('--prod') || String(env('NODE_ENV') || '').toLowerCase() === 'production';

const findings = [];
const block = (title, detail) => findings.push({ level: 'BLOCK', title, detail });
const warn = (title, detail) => findings.push({ level: 'WARN', title, detail });
const note = (title, detail) => findings.push({ level: 'NOTE', title, detail });

/* ── administrators ────────────────────────────────────────────────────── */
const accounts = (env('VWP_ADMIN_ACCOUNTS') || '').trim();
const adminPw = (env('VWP_ADMIN_PASSWORD') || '').trim();
const builtinOff = String(env('VWP_ADMIN_BUILTIN') || '').toLowerCase() === 'off';

if (!accounts && !adminPw && !builtinOff) {
  block('Administrator passwords are the ones that ship in the source',
    'An administrator can verify any mentor, change the platform fee and release any payout.\n'
    + '      Set VWP_ADMIN_ACCOUNTS=000001:<a long random password>, or VWP_ADMIN_BUILTIN=off\n'
    + '      to have one generated and printed once. The gateway refuses to start with the\n'
    + '      defaults on a public address, so this would fail the deploy rather than ship.');
} else if (accounts) {
  const weak = accounts.split(',')
    .map((pair) => { const at = pair.indexOf(':'); return { user: pair.slice(0, at).trim(), pw: pair.slice(at + 1).trim() }; })
    .filter((a) => a.user && a.pw.length < 16);
  if (weak.length) {
    block(`Administrator password${weak.length > 1 ? 's are' : ' is'} short`,
      `${weak.map((w) => w.user).join(', ')} — under 16 characters. This endpoint is throttled but public.`);
  } else {
    note('Administrators', `${accounts.split(',').length} account(s) from VWP_ADMIN_ACCOUNTS`);
  }
  if (/15081947|15081948/.test(accounts)) {
    block('VWP_ADMIN_ACCOUNTS still contains a shipped default password',
      'Those two passwords are printed in the README. Change them.');
  }
}
if (String(env('VWP_ALLOW_DEFAULT_ADMIN') || '').toLowerCase() === 'yes') {
  block('VWP_ALLOW_DEFAULT_ADMIN=yes is set',
    'This exists to let a demo on a trusted network through the boot guard.\n'
    + '      It has no business in a deploy — remove it.');
}

/* ── where the data lives ──────────────────────────────────────────────── */
const dataDir = env('VWP_DATA_DIR') || join(ROOT, 'data');
if (PROD) {
  const inRepo = !env('VWP_DATA_DIR');
  if (inRepo) {
    warn('Data is being written inside the application directory',
      `${dataDir}\n`
      + '      Mentors, meetings, threads, support tickets, sessions and every uploaded\n'
      + '      file live here. On a container this directory is part of the image and is\n'
      + '      replaced on the next deploy — every mentor application, every conversation\n'
      + '      and every attachment goes with it.\n'
      + '      Set VWP_DATA_DIR to a mounted volume.');
  } else {
    note('Data directory', dataDir);
  }
  if (existsSync(dataDir)) {
    try {
      const uploads = join(dataDir, 'uploads');
      if (existsSync(uploads)) {
        const size = readdirSize(uploads);
        note('Attachments on disk', `${(size / (1024 * 1024)).toFixed(1)} MB in ${dataDir}/uploads`);
      }
    } catch { /* size is a nicety, not a check */ }
  }
}

function readdirSize(dir) {
  let total = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    total += entry.isDirectory() ? readdirSize(p) : statSync(p).size;
  }
  return total;
}

/* ── secrets that must not travel ──────────────────────────────────────── */
if (existsSync(join(ROOT, '.env'))) {
  const gitignore = existsSync(join(ROOT, '.gitignore'))
    ? readFileSync(join(ROOT, '.gitignore'), 'utf8') : '';
  if (!/^\s*\.env\s*$/m.test(gitignore)) {
    block('.env exists and .gitignore does not list it',
      'Everything in it is one `git add .` away from being public.');
  }
  /* Comment lines stripped before the scan. What follows is looking for a
     secret that is SET, and a `.env` whose comments explain what a
     service-role key is would otherwise be reported as containing one. A
     check that fires on its own documentation is a check people learn to
     scroll past, which costs more than it ever catches. */
  const raw = readFileSync(join(ROOT, '.env'), 'utf8')
    .split(/\r?\n/).filter((line) => !/^\s*#/.test(line)).join('\n');
  for (const [name, pattern] of [
    ['a Razorpay live key', /rzp_live_[A-Za-z0-9]/],
    /* Both spellings: the legacy service_role JWT, and sb_secret_… which
       replaces it. */
    ['a Supabase service-role key', /service_role|sb_secret_/i],
    ['a Google client secret', /GOCSPX-/],
  ]) {
    if (pattern.test(raw)) note('.env contains ' + name, 'Expected for a real deploy — make sure it is not in version control.');
  }
}

/* ── the reset-link echo ───────────────────────────────────────────────── */
const echo = String(env('VWP_RESET_ECHO') || '').toLowerCase();
if (PROD && echo !== 'off') {
  note('Password-reset links are echoed on loopback',
    'The gateway already withholds them from anything that is not a loopback request,\n'
    + '      so this is safe as it stands. VWP_RESET_ECHO=off closes even that, and is worth\n'
    + '      setting once real email is wired up (deliverReset in gateway/auth.js).');
}

/* ── the public origin ─────────────────────────────────────────────────── */
const publicUrl = (env('PUBLIC_URL') || '').trim();
if (PROD && !publicUrl) {
  warn('PUBLIC_URL is not set',
    'Password-reset links, the Google OAuth callback and every absolute URL the\n'
    + '      product prints are built from this. Without it they point at localhost.');
} else if (publicUrl && !/^https:\/\//i.test(publicUrl)) {
  warn('PUBLIC_URL is not https',
    `${publicUrl}\n`
    + '      Session cookies are only marked Secure behind TLS. Over plain http the session\n'
    + '      token travels in clear text.');
} else if (publicUrl) {
  note('Public URL', publicUrl);
}

/* ── the build ─────────────────────────────────────────────────────────── */
const built = existsSync(join(ROOT, 'dist', 'portals'));
if (PROD && !built) {
  warn('The portals have not been built',
    'Without `npm run build`, every visitor downloads a 2.8 MB JSX compiler and waits\n'
    + '      for it to compile the page before anything renders. See scripts/build.js.');
} else if (built) {
  note('Portals', 'built — dist/ will be served instead of shell/');
}

/* ── payments ──────────────────────────────────────────────────────────── */
const rzpKey = (env('RAZORPAY_KEY_ID') || '').trim();
const rzpSecret = (env('RAZORPAY_KEY_SECRET') || '').trim();
const rzpHook = (env('RAZORPAY_WEBHOOK_SECRET') || '').trim();
if (rzpKey && !rzpSecret) block('RAZORPAY_KEY_ID is set but RAZORPAY_KEY_SECRET is not', 'Orders cannot be created.');
if (rzpKey && !rzpHook) {
  warn('No RAZORPAY_WEBHOOK_SECRET',
    'Webhooks cannot be verified, so a payment confirmation cannot be trusted.');
}
if (PROD && rzpKey.startsWith('rzp_test_')) {
  warn('Razorpay is in test mode', 'rzp_test_… — real bookings will not take real money.');
}
if (!rzpKey) note('Payments', 'Razorpay is not configured — paid sessions will be refused, free ones work.');

/* ── payouts ────────────────────────────────────────────────────────────────
   The other direction, checked separately because it fails separately — and
   the failure is silent. A deployment can take money all day with Route off
   and nobody finds out until a mentor asks where theirs is. */
const routeOff = (env('RAZORPAY_ROUTE') || '').trim().toLowerCase() === 'off';
/* Which arrangement pays mentors. Reported first and plainly, because it is
   the difference between "the platform sends money" and "a person does" —
   and under the second one, nothing on this deploy will chase a late payout
   except somebody reading the admin queue. */
const payoutMode = env('VWP_PAYOUT_MODE') === 'route' ? 'route' : 'manual';
const dueHours = (env('VWP_PAYOUT_DUE_HOURS') || '48').trim();

if (payoutMode === 'manual') {
  note('Payouts', `By hand over UPI, within ${dueHours}h of a session being delivered. `
    + 'No transfer is created at the provider: the whole payment stays in the platform balance and '
    + 'an administrator sends the mentor\'s share from the payout queue in the admin console. '
    + 'Nothing retries itself — a payout nobody sends is a payout nobody made.');
} else if (rzpKey && routeOff) {
  warn('Razorpay Route is switched off',
    'Payments work; mentors\' shares stay in the platform balance and are recorded as owed. '
    + 'Clear RAZORPAY_ROUTE once Route is activated on the account.');
} else if (rzpKey) {
  note('Payouts', 'Route enabled in configuration — still subject to Razorpay approving Route on the account.');
} else {
  note('Payouts', 'Simulated — the whole payout lifecycle runs and no money moves.');
}

/* The fee model is a business decision that changes what every mentor earns.
   Stated at deploy time, so nobody discovers it from a payout. */
const feeModel = (env('VWP_EXPERT_FEE_MODEL') || 'inclusive').trim();
const feePct = (env('VWP_EXPERT_PLATFORM_FEE_PCT') || '20').trim();
note('The split', feeModel === 'additive'
  ? `additive — the mentor keeps their listed price and ${feePct}% is added on top for the founder`
  : `inclusive — the founder pays the listed price; ${feePct}% is the platform fee and the rest is the mentor's`);

/* A store that cannot hold a critical section across processes is a real
   hazard for money specifically, and only for money. */
if (PROD && (env('VWP_STORE') || 'json').trim().toLowerCase() !== 'supabase') {
  warn('The money layer is on the ' + ((env('VWP_STORE') || 'json').trim()) + ' store',
    'Its critical section holds within one Node process and is worthless across two — '
    + 'two payments can admit two sessions. Set VWP_STORE=supabase for a real deployment.');
}


/* ── Supabase ──────────────────────────────────────────────────────────────
   Three failure modes, and the third is the one worth a whole check.

   Half-configured    a URL without a key, or the reverse. Sign-in then fails
                      at the one moment it is most visible, and the page has
                      already rendered a button promising it works.
   Buttons that lie   SUPABASE_AUTH_GOOGLE=on with no Supabase at all renders
                      a Google button that cannot do anything. Same for
                      LinkedIn and for SMS.
   THE SERVICE-ROLE KEY WHERE THE ANON KEY BELONGS. That key bypasses
                      row-level security completely. Putting it in
                      SUPABASE_ANON_KEY publishes it to every browser that
                      loads the sign-in page — and from there it reads every
                      booking, every payment and every private message on the
                      platform. It is one paste away from happening, the two
                      values look identical at a glance, and nothing else in
                      this product would notice. */
const sbUrl = (env('SUPABASE_URL') || '').trim();
const sbAnon = (env('SUPABASE_ANON_KEY') || '').trim();
const sbService = (env('SUPABASE_SERVICE_ROLE_KEY') || '').trim();

/* A Supabase key names the role it carries — a legacy key inside a JWT claim,
   a current one in its own prefix. Both are READ here rather than pattern-
   matched against the word "service_role" appearing somewhere in a string,
   because a substring is a guess and this particular check is the difference
   between a public key on the sign-in page and full database access on it.

   The prefixed forms matter now rather than later: `sb_publishable_…` and
   `sb_secret_…` replace the anon and service_role JWTs, they are not JWTs, so
   the decode below returns nothing for either — and a check that silently
   answers "" for a secret key is worse than no check, because it reads as a
   pass. The prefix IS the claim for those two. */
function keyRole(key) {
  const k = String(key ?? '').trim();
  if (k.startsWith('sb_secret_')) return 'service_role';
  if (k.startsWith('sb_publishable_')) return 'anon';
  try {
    const payload = JSON.parse(Buffer.from(k.split('.')[1], 'base64url').toString('utf8'));
    return String(payload.role || '');
  } catch { return ''; }
}

if (sbAnon && keyRole(sbAnon) === 'service_role') {
  block('SUPABASE_ANON_KEY holds a SERVICE ROLE key',
    'That key bypasses row-level security. The gateway serves SUPABASE_ANON_KEY to\n'
    + 'every sign-in page, so this publishes full database access to anybody who\n'
    + 'opens the site. Swap it for the publishable (or anon) key from\n'
    + 'Settings → API Keys.');
}
if (sbService && keyRole(sbService) === 'anon') {
  block('SUPABASE_SERVICE_ROLE_KEY holds the anon key',
    'VWP_STORE=supabase will be refused by row-level security on every read.');
}

if (sbUrl && !sbAnon) {
  block('SUPABASE_URL is set but SUPABASE_ANON_KEY is not',
    'Sign-in pages cannot talk to Supabase. Password sign-in still works.');
}
if (sbAnon && !sbUrl) {
  block('SUPABASE_ANON_KEY is set but SUPABASE_URL is not', 'Nothing to point it at.');
}

const wantsGoogle = String(env('SUPABASE_AUTH_GOOGLE') || '').trim() === 'on';
const wantsLinkedIn = String(env('SUPABASE_AUTH_LINKEDIN') || '').trim() === 'on';
const wantsPhone = String(env('SUPABASE_AUTH_PHONE') || '').trim() === 'on';
if ((wantsGoogle || wantsLinkedIn || wantsPhone) && !(sbUrl && sbAnon)) {
  warn('A sign-in provider is switched on with no Supabase project',
    'SUPABASE_AUTH_GOOGLE / _LINKEDIN / _PHONE are declarations that those\n'
    + 'providers work. Without SUPABASE_URL and SUPABASE_ANON_KEY nothing renders,\n'
    + 'which is safe — but the intent and the configuration disagree.');
}
if (PROD && sbUrl && sbAnon && !wantsGoogle && !wantsLinkedIn && !wantsPhone) {
  note('Supabase sign-in', 'Configured, email only — Google, LinkedIn and phone are off.');
} else if (sbUrl && sbAnon) {
  note('Supabase sign-in', `Configured${wantsGoogle ? ' · Google' : ''}`
    + `${wantsLinkedIn ? ' · LinkedIn' : ''}${wantsPhone ? ' · phone' : ''}`);
}

/* ── the store ─────────────────────────────────────────────────────────── */
const store = (env('VWP_STORE') || 'json').trim().toLowerCase();
if (store === 'supabase') {
  if (!sbUrl || !sbService) {
    block('VWP_STORE=supabase without SUPABASE_SERVICE_ROLE_KEY',
      'That table is closed to every role but service. The gateway will fail on\n'
      + 'its first write, which is somebody losing a booking.');
  } else {
    note('Store', 'supabase — run supabase/migrations/0001_vwp_store.sql if you have not');
  }
  note('Credentials are still on disk',
    'VWP_STORE does not cover auth.js. VWP_DATA_DIR still needs to survive a\n'
    + 'restart, or every account goes with it. See docs/DEPLOY-PRODUCTION.md.');
} else if (store === 'memory') {
  if (PROD) {
    block('VWP_STORE=memory in production',
      'Nothing is persisted. Every booking, payment and notification is lost on\n'
      + 'restart.');
  } else {
    note('Store', 'memory — nothing is being persisted');
  }
}

/* ── report ────────────────────────────────────────────────────────────── */
console.log('\n  ValWithProof — preflight' + (PROD ? '  (production)' : '  (development)'));
console.log('  ─────────────────────────────────────────────');
const order = { BLOCK: 0, WARN: 1, NOTE: 2 };
findings.sort((a, b) => order[a.level] - order[b.level]);
if (!findings.length) console.log('  Nothing to report.');
for (const f of findings) {
  const mark = f.level === 'BLOCK' ? '✗' : f.level === 'WARN' ? '!' : '·';
  console.log(`\n  ${mark} ${f.level}  ${f.title}`);
  if (f.detail) for (const line of f.detail.split('\n')) console.log(`      ${line.replace(/^ {6}/, '')}`);
}
const blocks = findings.filter((f) => f.level === 'BLOCK').length;
const warns = findings.filter((f) => f.level === 'WARN').length;
console.log('\n  ─────────────────────────────────────────────');
console.log(`  ${blocks} blocking, ${warns} warning${warns === 1 ? '' : 's'}\n`);
if (blocks) process.exitCode = 1;
