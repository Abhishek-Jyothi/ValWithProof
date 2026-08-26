/* Verification harness for the logging work. Run from the repo root. */

import { spawn } from 'node:child_process';

let pass = 0, fail = 0;
const ok = (t, c, d = '') => { c ? (pass++, console.log(`  \x1b[32m✓\x1b[0m ${t}`)) : (fail++, console.log(`  \x1b[31m✗\x1b[0m ${t}  \x1b[2m${d}\x1b[0m`)); };
const head = (t) => console.log(`\n\x1b[1m${t}\x1b[0m`);

/* Each case runs in its own process, because installConsole() and the level
   are process-wide by design and a test that shared one would be testing the
   order it happened to run in. */
function run(env, source) {
  return new Promise((resolve) => {
    const p = spawn(process.execPath, ['--input-type=module', '-e', source], {
      env: { ...process.env, ...env },
      cwd: process.cwd(),
    });
    let out = '';
    p.stdout.on('data', (c) => { out += c; });
    p.stderr.on('data', (c) => { out += c; });
    p.on('close', (code) => resolve({ out, code }));
  });
}

/* Every case installs the console, because that is what the product does:
   gateway/log-install.js is the first import in server.js. Testing a bare
   console.log would be testing node, not this code. */
const IMPORT = "const { default: log, redact, installConsole, installCrashHandlers } = await import('./gateway/log.js'); installConsole();";

/* ── redaction ──────────────────────────────────────────────────────────── */

head('REDACTION — what must never reach a deploy log');

const secrets = [
  ['a password-reset link', 'http://localhost:8080/founder?reset=E_D7_8Z4iqyXgvY904w1y1J2oOd2TqkY1o0_OwjqbRQ', 'E_D7_8Z4iqyXgvY904w1y1J2oOd2TqkY'],
  ['a live Razorpay key', 'key is rzp_live_9A8B7C6D5E4F3G', 'rzp_live_9A8B7C6D5E4F3G'],
  ['a test Razorpay key', 'key is rzp_test_ABCDEF123456', 'rzp_test_ABCDEF123456'],
  ['a Basic authorization header', 'authorization: Basic cnpwX2xpdmU6c2VjcmV0dmFsdWU=', 'cnpwX2xpdmU6c2VjcmV0dmFsdWU='],
  ['a bearer token', 'Authorization: Bearer ya29.a0AfH6SMBx-notreal-token', 'ya29.a0AfH6SMBx-notreal-token'],
  ['a webhook signature header', 'x-razorpay-signature: 9f86d081884c7d659a2feaa0c55ad015a', '9f86d081884c7d659a2feaa0c55ad015a'],
  ['a password in a query or body', 'password=hunter2hunter2', 'hunter2hunter2'],
  ['a JSON secret field', '{"client_secret":"GOCSPX-abc123def456"}', 'GOCSPX-abc123def456'],
  ['a session cookie', 'cookie: vwp_session=s%3AabcdefghijklmnopQRST', 'abcdefghijklmnopQRST'],
  ['a Google Meet room code', 'join https://meet.google.com/abc-defg-hij now', 'abc-defg-hij'],
  ['a Postgres URL with a password', 'postgres://vwp:sup3rs3cret@db.internal:5432/vwp', 'sup3rs3cret'],
];

for (const [what, line, mustNotAppear] of secrets) {
  const r = await run({}, `${IMPORT} console.log(${JSON.stringify(line)});`);
  ok(`${what} is blanked`, !r.out.includes(mustNotAppear), r.out.trim().slice(0, 110));
}

const keepsShape = await run({}, `${IMPORT} console.log('booking eb_abc123 paid ₹2,400 for mentor mt_9xy');`);
ok('an ordinary line is left alone', keepsShape.out.includes('eb_abc123') && keepsShape.out.includes('mt_9xy'), keepsShape.out.trim().slice(0, 110));

const inError = await run({}, `${IMPORT} console.error(new Error('POST failed with authorization: Basic c2VjcmV0dmFsdWVoZXJl'));`);
ok('a secret inside an Error message is blanked too', !inError.out.includes('c2VjcmV0dmFsdWVoZXJl'), inError.out.trim().slice(0, 110));

const inObject = await run({}, `${IMPORT} console.log({ note: 'key rzp_live_ZZZZZZZZZZ', bookingId: 'eb_1' });`);
ok('a secret nested in an object is blanked', !inObject.out.includes('rzp_live_ZZZZZZZZZZ') && inObject.out.includes('eb_1'), inObject.out.trim().slice(0, 110));

const off = await run({ VWP_LOG_REDACT: 'off' }, `${IMPORT} console.log('rzp_live_VISIBLE12345');`);
ok('VWP_LOG_REDACT=off turns it off for local debugging', off.out.includes('rzp_live_VISIBLE12345'), off.out.trim().slice(0, 90));

/* ── levels ─────────────────────────────────────────────────────────────── */

head('LEVELS — a production log stream that is worth reading');

const noisy = `${IMPORT} installConsole();
console.log('[MEET] join id=x as=founder');
console.log('  Listening 0.0.0.0:8080');
console.warn('  something is probably wrong');
console.error('  something is broken');
log.banner('  BANNER LINE');`;

const atInfo = await run({}, noisy);
ok('at info, per-request tracing is dropped', !atInfo.out.includes('[MEET]'), atInfo.out.trim().slice(0, 140));
ok('at info, the boot banner survives', atInfo.out.includes('Listening 0.0.0.0:8080'));
ok('at info, warnings and errors survive', atInfo.out.includes('probably wrong') && atInfo.out.includes('is broken'));

const atDebug = await run({ VWP_LOG_LEVEL: 'debug' }, noisy);
ok('at debug, the tracing comes back', atDebug.out.includes('[MEET]'), atDebug.out.trim().slice(0, 140));

const atWarn = await run({ VWP_LOG_LEVEL: 'warn' }, noisy);
ok('at warn, ordinary lines are dropped', !atWarn.out.includes('Listening 0.0.0.0:8080'), atWarn.out.trim().slice(0, 140));
ok('at warn, warnings and errors stay', atWarn.out.includes('probably wrong') && atWarn.out.includes('is broken'));
ok('at warn, the banner still prints', atWarn.out.includes('BANNER LINE'));

const atSilent = await run({ VWP_LOG_LEVEL: 'silent' }, noisy);
ok('at silent, even errors are dropped', !atSilent.out.includes('is broken'), atSilent.out.trim().slice(0, 120));
ok('at silent, the banner STILL prints — a refusal to start must be readable', atSilent.out.includes('BANNER LINE'));

const typo = await run({ VWP_LOG_LEVEL: 'verbose' }, `${IMPORT} installConsole(); console.log('  hello');`);
ok('a typo in VWP_LOG_LEVEL says so instead of silently changing behaviour', typo.out.includes('is not a level'), typo.out.trim().slice(0, 140));
ok('and falls back to info rather than to nothing', typo.out.includes('hello'));

/* ── crashes ────────────────────────────────────────────────────────────── */

head('CRASHES — the ones that were killing the gateway');

const rejection = await run({}, `${IMPORT} installCrashHandlers();
Promise.reject(new Error('upstream said no'));
setTimeout(() => { console.log('STILL ALIVE'); process.exit(0); }, 120);`);
ok('an unhandled rejection no longer kills the process', rejection.code === 0 && rejection.out.includes('STILL ALIVE'), `exit ${rejection.code} ${rejection.out.trim().slice(0, 120)}`);
ok('and is reported rather than swallowed', rejection.out.includes('unhandled rejection'), rejection.out.trim().slice(0, 120));

const epipe = await run({}, `${IMPORT} installCrashHandlers();
const e = new Error('write EPIPE'); e.code = 'EPIPE';
setTimeout(() => { throw e; }, 20);
setTimeout(() => { console.log('STILL ALIVE'); process.exit(0); }, 200);`);
ok('an EPIPE from a dead log stream is ignored, not fatal', epipe.code === 0 && epipe.out.includes('STILL ALIVE'), `exit ${epipe.code} ${epipe.out.trim().slice(0, 120)}`);

const reset = await run({}, `${IMPORT} installCrashHandlers();
const e = new Error('client hung up'); e.code = 'ECONNRESET';
setTimeout(() => { throw e; }, 20);
setTimeout(() => { console.log('STILL ALIVE'); process.exit(0); }, 200);`);
ok('a client hanging up mid-response is ignored too', reset.code === 0 && reset.out.includes('STILL ALIVE'), `exit ${reset.code}`);

const real = await run({}, `${IMPORT} installCrashHandlers();
setTimeout(() => { throw new Error('genuinely broken'); }, 20);
setTimeout(() => { console.log('SHOULD NOT REACH'); }, 400);`);
ok('a real uncaught exception still exits non-zero', real.code === 1, `exit ${real.code}`);
ok('and says what it was before it goes', real.out.includes('genuinely broken'), real.out.trim().slice(0, 140));
ok('and does not keep serving afterwards', !real.out.includes('SHOULD NOT REACH'));

const fatalSecret = await run({}, `${IMPORT} installCrashHandlers();
setTimeout(() => { throw new Error('failed calling https://api:rzp_live_SECRETVALUE@x.test/'); }, 20);`);
ok('even a fatal stack has its secrets blanked', !fatalSecret.out.includes('rzp_live_SECRETVALUE'), fatalSecret.out.trim().slice(0, 140));

console.log('\n──────────────────────────────────────────────');
console.log(fail ? `\x1b[31m  ${fail} failed\x1b[0m, ${pass} passed.` : `\x1b[32m  ${pass} passed, 0 failed.\x1b[0m`);
process.exit(fail ? 1 : 0);
