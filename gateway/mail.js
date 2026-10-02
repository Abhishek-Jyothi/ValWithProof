/* ─────────────────────────────────────────────────────────────────────────
   Outbound mail.

   An SMTP client written against node:tls and node:net, because this gateway
   has zero dependencies and adding a mail library to send two paragraphs of
   text would make that library the largest thing in the tree. SMTP is a line
   protocol from 1982; the part of it a transactional sender needs is EHLO, an
   optional STARTTLS upgrade, one AUTH mechanism, and MAIL/RCPT/DATA.

   What this is NOT: a mail server, a queue, or a retry engine. It opens a
   connection, sends one message, closes. A failure comes back as a failure and
   the caller decides what to do — which for meeting reminders means "do not
   record it as sent, and try again on the next sweep".

   Configuration, all from the environment, none of it compiled in:

     SMTP_HOST      the server. ABSENT MEANS MAIL IS OFF: every send becomes a
                    no-op that says so, and nothing throws. A deploy with no
                    mail configured is a supported deploy.
     SMTP_PORT      465 implicit TLS (default), 587 STARTTLS, 25 plain.
     SMTP_USER      username. Absent = no AUTH is attempted at all.
     SMTP_PASS      password, or an app password.
     SMTP_FROM      "ValWithProof <no-reply@yourdomain>". Falls back to
                    SMTP_USER, since a From nobody set is worse than a From
                    that is at least a real mailbox.
     SMTP_SECURE    force implicit TLS on or off. Inferred from the port
                    otherwise, which is correct on every host worth using.
     SMTP_EHLO      the name this client announces. Defaults to the machine's.
     SMTP_REJECT_UNAUTHORIZED
                    'no' to accept a self-signed certificate — for a mail
                    server on your own network, and nothing else.

   Gmail needs an App Password (SMTP_HOST=smtp.gmail.com, SMTP_PORT=465);
   Google refuses an account password whatever it is.
   ───────────────────────────────────────────────────────────────────────── */

import { connect as netConnect } from 'node:net';
import { connect as tlsConnect } from 'node:tls';
import { hostname } from 'node:os';

/* Trimmed, and with one pair of wrapping quotes removed: a dashboard value
   pasted as "ValWithProof <a@b.c>" keeps its quotes, and they would make an
   otherwise good address unreadable. */
const env = (k, d = '') => String(process.env[k] ?? d).trim().replace(/^(['"])(.*)\1$/s, '$2').trim();

const HOST = env('SMTP_HOST');
const PORT = Number(env('SMTP_PORT', '465')) || 465;
const USER = env('SMTP_USER');
const PASS = env('SMTP_PASS');
/* SMTP_FROM when it holds a readable address; otherwise the account being
   signed in as, which is the sender Gmail and most hosts insist on anyway.
   A From that cannot be parsed used to switch mail off entirely even with a
   perfectly good SMTP_USER beside it. */
const FROM = addr(env('SMTP_FROM'))
  ? env('SMTP_FROM')
  : (addr(USER) ? `ValWithProof <${addr(USER)}>` : env('SMTP_FROM'));
const FROM_SOURCE = addr(env('SMTP_FROM')) ? 'SMTP_FROM' : addr(USER) ? 'SMTP_USER' : null;
const EHLO_NAME = env('SMTP_EHLO') || hostname() || 'valwithproof';
const SECURE = env('SMTP_SECURE')
  ? /^(1|yes|true|on)$/i.test(env('SMTP_SECURE'))
  : PORT === 465;
const REJECT_UNAUTHORIZED = !/^(0|no|false|off)$/i.test(env('SMTP_REJECT_UNAUTHORIZED', 'yes'));

/* SNI carries a HOSTNAME. RFC 6066 forbids an IP there, and Node warns about
   it today and will drop it later — so a deploy pointing at a mail server by
   address gets `undefined`, which is the correct value rather than a value
   that is about to stop working. */
const SERVERNAME = /^[\d.]+$|:/.test(HOST) ? undefined : HOST;

const TIMEOUT_MS = 20_000;

/** Is there anywhere to send mail? Callers check before composing anything. */
export const mailEnabled = () => Boolean(HOST && addr(FROM));

/** What is configured, for the boot banner. Never returns the password. */
export function mailStatus() {
  if (!HOST) return { on: false, why: 'SMTP_HOST is not set' };
  if (!addr(FROM)) {
    /* Say which values were looked at and what shape they had, never what
       they are — the boot banner goes to the deploy log. */
    const shape = (v) => (!v ? 'empty' : v.includes('@') ? 'not an email address' : 'has no @');
    return { on: false, why: `neither SMTP_FROM (${shape(env('SMTP_FROM'))}) nor SMTP_USER (${shape(USER)}) is a valid address` };
  }
  return { on: true, host: HOST, port: PORT, secure: SECURE, auth: Boolean(USER), from: FROM, fromSource: FROM_SOURCE };
}

/* ══════════════════════════════════════════════════════════════════════════
   The wire.

   One small class so the conversation reads as a conversation: `say` a
   command, `await` the reply, check its code. An SMTP reply is one or more
   lines sharing a code; continuation lines are `250-…` and the final one is
   `250 …`, and the difference is the only framing the protocol gives you.
   Reading the first packet and acting on it is how a client works against
   every server except the one that splits its greeting.
   ══════════════════════════════════════════════════════════════════════════ */
class Session {
  constructor(socket) {
    this.buf = '';
    this.pending = null;          // { resolve, reject }
    this.socket = null;
    this.on = null;               // the handlers this session put on the socket
    this.attach(socket);
  }

  /**
   * Bind to a socket, releasing the previous one first.
   *
   * `detach` is what makes a STARTTLS upgrade work rather than hang. Wrapping
   * a live socket in a TLSSocket does not remove the listeners already on it,
   * so without this the session ends up bound to BOTH: the raw socket keeps
   * delivering the now-encrypted bytes into `buf`, where they match no reply
   * pattern, and the real plaintext coming out of the TLS layer never gets a
   * turn. The result is a connection that is open, healthy, and silent until
   * the read timer fires.
   */
  attach(socket) {
    this.detach();
    this.socket = socket;
    this.buf = '';
    this.on = {
      data: (c) => this.onData(c),
      error: (e) => this.fail(e),
      close: () => this.fail(new Error('the mail server closed the connection')),
    };
    socket.setNoDelay(true);
    socket.on('data', this.on.data);
    socket.on('error', this.on.error);
    socket.on('close', this.on.close);
  }

  detach() {
    if (!this.socket || !this.on) return;
    this.socket.off('data', this.on.data);
    this.socket.off('error', this.on.error);
    this.socket.off('close', this.on.close);
    this.on = null;
  }

  onData(chunk) {
    this.buf += chunk.toString('utf8');
    /* A reply is complete when a line starts with three digits followed by a
       SPACE — that is its last line. `250-…` is a continuation and must not
       resolve anything.

       The terminating newline is REQUIRED by this match, not optional. Without
       it a half-arrived final line would resolve, `this.buf` would be cleared,
       and the rest of that line would be lost — silently, and only against
       servers whose packets happen to split there. */
    const m = /^(\d{3}) [^\n]*\r?\n/m.exec(this.buf);
    if (!m) return;
    const reply = { code: Number(m[1]), text: this.buf.trim() };
    this.buf = '';
    this.settle('resolve', reply);
  }

  fail(err) { this.settle('reject', err); }

  /** Hand the outstanding read its answer, exactly once. */
  settle(how, value) {
    const p = this.pending;
    if (!p) return;
    this.pending = null;
    p[how](value);
  }

  /** Wait for the next complete reply. */
  read() {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => this.fail(new Error(`SMTP timed out after ${TIMEOUT_MS}ms waiting for a reply`)),
        TIMEOUT_MS,
      );
      this.pending = {
        resolve: (v) => { clearTimeout(timer); resolve(v); },
        reject: (e) => { clearTimeout(timer); reject(e); },
      };
    });
  }

  /**
   * Send a command and require a reply in the given class (2xx, 3xx…).
   *
   * A rejection carries the SERVER'S OWN last line, because that line is
   * almost always the actual fix: "534 Application-specific password
   * required" says precisely what is wrong, and replacing it with "auth
   * failed" throws away the only useful thing in the exchange.
   */
  async say(line, expect, { secret = false } = {}) {
    this.socket.write(line + '\r\n');
    const reply = await this.read();
    if (expect && Math.floor(reply.code / 100) !== expect) {
      const last = reply.text.split('\n').pop().trim();
      const shown = secret ? '<credentials>' : line.split('\r\n')[0].slice(0, 60);
      throw new Error(`SMTP refused "${shown}" — ${last}`);
    }
    return reply;
  }
}

const connectTls = (opts) => new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('TLS handshake timed out')), TIMEOUT_MS);
  const s = tlsConnect(opts, () => { clearTimeout(timer); s.setTimeout(0); resolve(s); });
  s.once('error', (e) => { clearTimeout(timer); reject(e); });
});

const connectPlain = (opts) => new Promise((resolve, reject) => {
  const s = netConnect(opts, () => resolve(s));
  s.once('error', reject);
  s.setTimeout(TIMEOUT_MS, () => reject(new Error('connect timed out')));
});

/**
 * Send one message.
 *
 * Resolves { ok:true } or { ok:false, error } and never throws: every caller
 * is a background sweep, where a thrown error is an unhandled rejection that
 * takes something unrelated down with it.
 */
export async function sendMail({ to, subject, text, html, replyTo }) {
  if (!mailEnabled()) return { ok: false, error: 'mail is not configured (SMTP_HOST unset)' };

  const rcpt = [...new Set((Array.isArray(to) ? to : [to]).map(addr).filter(Boolean))];
  if (!rcpt.length) return { ok: false, error: 'no valid recipient address' };

  let session = null;
  try {
    const socket = SECURE
      ? await connectTls({ host: HOST, port: PORT, servername: SERVERNAME,
                           rejectUnauthorized: REJECT_UNAUTHORIZED })
      : await connectPlain({ host: HOST, port: PORT });
    socket.setTimeout(0);       // the per-reply timer in read() owns timing now

    session = new Session(socket);
    const greeting = await session.read();
    if (Math.floor(greeting.code / 100) !== 2) {
      throw new Error(`the mail server said ${greeting.text.split('\n').pop().trim()}`);
    }

    let caps = await session.say(`EHLO ${EHLO_NAME}`, 2);

    if (!SECURE) {
      const offersStartTls = /\bSTARTTLS\b/i.test(caps.text);
      /* A password must not cross an unencrypted socket. A server that cannot
         upgrade AND credentials that would be sent is a refusal, not a
         downgrade — silently sending them in the clear is the failure mode
         this check exists to make impossible. */
      if (!offersStartTls) {
        if (USER) throw new Error('the server does not offer STARTTLS; refusing to send credentials unencrypted');
      } else {
        await session.say('STARTTLS', 2);
        const upgraded = await connectTls({
          socket, servername: SERVERNAME, rejectUnauthorized: REJECT_UNAUTHORIZED,
        });
        session.attach(upgraded);
        /* EHLO again. The capability list before and after an upgrade are two
           different lists, and AUTH normally appears only in the second. */
        caps = await session.say(`EHLO ${EHLO_NAME}`, 2);
      }
    }

    if (USER) {
      /* AUTH LOGIN rather than PLAIN: universally supported, and its two
         base64 tokens are prompted for separately, so a rejection points at
         the username or the password rather than at one opaque blob. */
      await session.say('AUTH LOGIN', 3);
      await session.say(Buffer.from(USER, 'utf8').toString('base64'), 3, { secret: true });
      await session.say(Buffer.from(PASS, 'utf8').toString('base64'), 2, { secret: true });
    }

    await session.say(`MAIL FROM:<${addr(FROM)}>`, 2);
    for (const r of rcpt) await session.say(`RCPT TO:<${r}>`, 2);
    await session.say('DATA', 3);
    await session.say(`${stuff(compose({ to: rcpt, subject, text, html, replyTo }))}\r\n.`, 2);
    /* QUIT is best-effort. The message is accepted at the dot; a server that
       hangs up without answering QUIT has still delivered it, and failing here
       would report a delivered mail as failed and send it twice. */
    await session.say('QUIT', 0).catch(() => {});
    session.socket.end();
    return { ok: true };
  } catch (err) {
    try { session?.socket?.destroy(); } catch { /* already gone */ }
    return { ok: false, error: err.message };
  }
}

/* ══════════════════════════════════════════════════════════════════════════
   The message.
   ══════════════════════════════════════════════════════════════════════════ */

/** The address out of "Name <a@b.c>", or the string if it is already bare. */
function addr(s) {
  const m = /<([^>]+)>/.exec(String(s ?? ''));
  const out = (m ? m[1] : String(s ?? '')).trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(out) ? out : '';
}

/* Dot-stuffing, and it is required rather than tidy: a line consisting of a
   single "." ends DATA, so a message that happens to contain one would be
   truncated there and the rest of it interpreted as SMTP commands. */
const stuff = (body) => body.replace(/\r?\n/g, '\r\n').replace(/^\./gm, '..');

/* RFC 2047, for a subject with a rupee sign or an em dash in it. Raw UTF-8 in
   a header is undefined and comes out as mojibake often enough to matter. */
const encodeHeader = (s) => (/^[\x20-\x7E]*$/.test(String(s))
  ? String(s)
  : `=?UTF-8?B?${Buffer.from(String(s), 'utf8').toString('base64')}?=`);

function compose({ to, subject, text, html, replyTo }) {
  const id = `${Date.now().toString(36)}.${Math.random().toString(36).slice(2, 10)}`;
  const head = [
    `From: ${FROM}`,
    `To: ${to.join(', ')}`,
    `Subject: ${encodeHeader(subject)}`,
    `Date: ${new Date().toUTCString()}`,
    `Message-ID: <${id}@valwithproof>`,
    'MIME-Version: 1.0',
    /* These reminders are transactional, not correspondence. Saying so keeps
       them out of vacation-responder loops and out of the promotions tab. */
    'Auto-Submitted: auto-generated',
    'X-Auto-Response-Suppress: OOF, AutoReply',
  ];
  if (replyTo) head.push(`Reply-To: ${replyTo}`);

  /* Both parts, always, plain first: a client that cannot render HTML shows
     the text, one that can shows the HTML, and multipart/alternative is what
     tells it they are one message rather than two attachments. */
  if (html) {
    const b = `vwp_${id}`;
    head.push(`Content-Type: multipart/alternative; boundary="${b}"`);
    return [
      head.join('\r\n'), '',
      `--${b}`,
      'Content-Type: text/plain; charset=UTF-8',
      'Content-Transfer-Encoding: 8bit', '', text, '',
      `--${b}`,
      'Content-Type: text/html; charset=UTF-8',
      'Content-Transfer-Encoding: 8bit', '', html, '',
      `--${b}--`, '',
    ].join('\r\n');
  }

  head.push('Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: 8bit');
  return `${head.join('\r\n')}\r\n\r\n${text}`;
}
