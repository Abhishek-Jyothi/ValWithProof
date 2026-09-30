/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — the published documents, and the page that renders them.

   Four documents: the founder's terms, the mentor's terms, the mentor's
   confidentiality agreement (NDA), and the privacy
   policy. They are here rather than in `terms.js` for one reason — this file
   imports NOTHING. `terms.js` reaches into the money layer's store, because
   its job is recording who agreed to what; a build script that only wants to
   print the text should not have to load a storage driver to get it.

   So: content and rendering here, acceptance there. `terms.js` re-exports the
   two it needs, which keeps its own API exactly as it was.

   ── why these pages exist at a URL at all ────────────────────────────────

   The terms were readable inside the product: fetched from /api/terms and
   painted by React in the payment sheet and the mentor console. That is the
   right place for somebody using the product and the wrong place for
   everybody else — a payment provider verifying the site, a founder deciding
   whether to sign up, anybody who wants to read the refund policy before
   handing over a card. None of them have an account, and a crawler does not
   run JavaScript.

   `renderPolicyPage` produces one complete, self-contained HTML document with
   the text IN IT. No React, no fetch, no compiler: view-source shows the
   policy. The gateway serves it at /terms and /privacy, and the build writes
   the same two files into dist/ so the static host answers them without
   waking the gateway.

   ── keeping it true ──────────────────────────────────────────────────────

   The refund clauses below are not a summary of intent. Each one states what
   gateway/money/config.js actually does, and the numbers are quoted from its
   defaults — 24 hours, 50%, 100%, 20%, and 48 hours to pay a mentor out. If a
   default moves, the sentence here moves with it, because a published refund
   policy that disagrees with the code is the one kind of wrong that costs
   somebody money and gets the payment account suspended.

   The payout clause is the newest example of exactly that. Payouts were made
   through Razorpay Route and released after a 72-hour dispute window, and the
   mentor terms said so. They are now made by hand, by UPI, within 48 hours —
   `payoutMode` and `payoutDueHours` in config.js — and the terms say THAT,
   with the version bumped so every mentor is asked to accept the arrangement
   they are actually being paid under.
   ───────────────────────────────────────────────────────────────────────── */

/* Who is behind the site, said once. A terms page that names no operator is
   a terms page nobody has agreed with. */
export const OPERATOR = {
  platform: 'ValWithProof',
  legalName: 'Abhishek Jyothi',
  /* Sole proprietorship — stated plainly rather than dressed as a company,
     because claiming an entity that does not exist is worse than being
     small. */
  constitution: 'a sole proprietorship',
  site: 'https://www.valwithproof.com',
  contactEmail: 'contact@valwithproof.com',
  linkedin: 'https://www.linkedin.com/company/valwithproof/',
  instagram: 'https://www.instagram.com/valwithproof/',
  jurisdiction: 'Hyderabad, Telangana, India',
};

/* ═══════════════════════════════════════════════════════════════ founder ══ */

export const FOUNDER_TERMS = {
  id: 'founder',
  /* Bumped from 2026-08-26: the cancellation clause said a founder who
     cancels gets 50% back in every case, and the product has never behaved
     that way — it refunds in full outside 24 hours, and in full whenever the
     session was never agreed. Everyone is asked to accept again, which is
     what a version is for. */
  version: '2026-09-30',
  title: 'Founder Terms & Conditions',
  lede: 'By booking and paying for a mentoring session, the Founder agrees to the following terms:',
  clauses: [
    {
      heading: 'What you pay, and what it buys',
      body: 'The price shown on a mentor’s profile is the price the Founder pays — nothing is '
        + 'added at checkout. ValWithProof retains a 20% platform fee out of that amount and the '
        + 'mentor receives the remaining 80%. Payment is taken when the session is requested and '
        + 'buys one mentoring session of the length stated on the booking.',
    },
    {
      heading: 'A booking is not confirmed until the mentor accepts',
      body: 'Paying reserves the requested time; it does not confirm the session. The mentor may '
        + 'accept the requested slot, propose a different one, or decline. If the mentor declines, '
        + 'or proposes an alternative slot the Founder does not accept, the session was never '
        + 'agreed and the full amount — including the platform fee — is refunded automatically.',
    },
    {
      heading: 'Cancellation & refunds',
      body: 'If the Founder cancels 24 hours or more before the session starts, the full amount is '
        + 'refunded. If the Founder cancels within 24 hours of the start time, 50% of the amount is '
        + 'refunded and the remainder is retained towards platform and processing costs. If the '
        + 'Founder does not attend a confirmed session, no refund is due. If the mentor cancels or '
        + 'does not attend at the scheduled time (joining more than 15 minutes after the scheduled '
        + 'start counts as not attending), the Founder is refunded in full and ValWithProof retains '
        + 'no fee. Where '
        + 'the meeting could not take place for technical reasons, or neither side attended, the '
        + 'Founder is refunded in full. Refunds are issued to the original payment method through '
        + 'Razorpay and typically reach the account within 5–7 working days.',
    },
    {
      heading: 'Respect mentor privacy',
      body: 'Founders must not ask mentors to share personal information, contact details, social '
        + 'media accounts, or other private information during the meeting.',
    },
    {
      heading: 'Scope of the session',
      body: 'ValWithProof and the mentor are responsible only for conducting the booked mentoring '
        + 'session. Neither ValWithProof nor the mentor is responsible for complete product '
        + 'development, implementation, execution, or for guaranteeing the success of the '
        + 'Founder’s product or business.',
    },
    {
      heading: 'Use of guidance',
      body: 'Advice given during a session is professional guidance and discussion, not a '
        + 'professional opinion you are entitled to rely on. The Founder is responsible for '
        + 'evaluating and implementing any advice received.',
    },
    {
      heading: 'Conduct and access',
      body: 'ValWithProof may suspend or close an account that abuses the platform, harasses '
        + 'another user, or attempts to take payment for sessions outside it. Sessions already '
        + 'paid for are refunded in line with the policy above.',
    },
  ],
};

/* ════════════════════════════════════════════════════════════════ mentor ══ */

export const MENTOR_TERMS = {
  id: 'mentor',
  /* Bumped because the payout clause below changed in substance, not in
     wording: how a mentor is paid, by what route, and by when. MentorTermsGate
     re-asks on a version change, so every mentor sees the new arrangement
     before their next session rather than discovering it when the money
     arrives differently. That is the whole reason the version is a field. */
  version: '2026-09-30',
  title: 'Mentor Terms & Conditions',
  lede: 'By accepting and conducting a mentoring session, the Mentor agrees to the following terms:',
  clauses: [
    {
      heading: 'Meeting acceptance',
      body: 'Once a Founder has paid and requested a time slot, the Mentor is expected to accept '
        + 'and conduct the meeting at that time, or to propose an alternative the Founder can '
        + 'accept. A request the Mentor declines is refunded to the Founder in full.',
    },
    {
      heading: 'Platform fee and payouts',
      body: 'The Founder pays ValWithProof the session price the Mentor has set. ValWithProof '
        + 'retains a 20% platform fee out of that price; the remaining 80% is payable to the '
        + 'Mentor, subject to taxes and other applicable deductions. Payouts are made by '
        + 'ValWithProof directly, by UPI transfer to the UPI ID the Mentor has given, within 48 '
        + 'hours of the session being recorded as delivered. Founders never pay Mentors directly, '
        + 'and ValWithProof holds the payment until then. Each payout is recorded against the '
        + 'session with its transaction reference and is visible to the Mentor in their console.',
    },
    {
      heading: 'Not attending',
      body: 'The Mentor must attend each confirmed session at its scheduled time. Joining more '
        + 'than 15 minutes after the scheduled start counts as not attending. '
        + 'If the Mentor does not attend a confirmed session, or cancels it, the Mentor is paid '
        + 'nothing, ValWithProof retains no fee, and the Founder is refunded in full. Repeated '
        + 'non-attendance may end the Mentor’s listing.',
    },
    {
      heading: 'Verification',
      body: 'Mentors are listed only after ValWithProof has checked their identity and the '
        + 'professional claims on their profile. Identity documents supplied for that check are '
        + 'visible only to the Mentor and to ValWithProof administrators, are never shown to '
        + 'Founders, and are never published on a profile.',
    },
    {
      heading: 'Privacy & personal information',
      body: 'Mentors must not share personal contact details, phone numbers, private email '
        + 'addresses, social media accounts, or other sensitive personal information during a '
        + 'meeting, and must not take payment for sessions outside the platform.',
    },
    {
      heading: 'Scope of responsibility',
      body: 'The Mentor’s responsibility is limited to providing guidance during the booked '
        + 'session. The Mentor is not responsible for developing, implementing or completing the '
        + 'Founder’s product or business.',
    },
  ],
};

/* ═══════════════════════════════════════════════════════════ mentor NDA ══
   The confidentiality agreement a mentor signs before a founder's idea is
   put in front of them.

   Two layers, both recorded by gateway/security.js:

     platform   signed once per VERSION, in the mentor console, before the
                console will show a single founder brief or idea;
     per room   confirmed again for each meeting, booking and idea the mentor
                opens. The founder can see when that happened.

   The per-room confirmation is not a formality stacked on the first one. The
   platform signature says "I accept these obligations"; the room signature
   says "and I accepted them for THIS founder, at THIS time" — which is the
   record a founder needs if an idea ever turns up somewhere it should not.

   Written as obligations a mentor can actually meet during a 15-minute call,
   not as a boilerplate NDA. A clause nobody could comply with is one nobody
   reads. */

export const MENTOR_NDA = {
  id: 'mentor-nda',
  version: '2026-09-16',
  title: 'Mentor Confidentiality Agreement (NDA)',
  lede: 'Founders share unreleased ideas, plans and documents with you through ValWithProof. '
    + 'Before you read any of it, you agree to the following — for every founder, every brief, '
    + 'every idea and every meeting on the platform:',
  clauses: [
    {
      heading: 'What is confidential',
      body: 'Everything a Founder shares with you through the platform is Confidential '
        + 'Information: their idea, brief, pitch, product plans, customers, metrics, files, '
        + 'messages, and anything said in a session. It stays confidential unless it was already '
        + 'public, or you can show you knew it before the Founder shared it.',
    },
    {
      heading: 'Use it only to advise',
      body: 'You may use Confidential Information only to advise that Founder. You must not build, '
        + 'invest in, pitch, sell, or help anybody else build the Founder’s idea or a close copy of '
        + 'it using what you learned, and you must not approach the Founder’s customers, partners or '
        + 'team using that information.',
    },
    {
      heading: 'Do not disclose or copy',
      body: 'You must not share Confidential Information with anyone, publish it, post it, or feed '
        + 'it into a public AI tool. You must not record a session, screenshot, download or keep '
        + 'copies of a Founder’s files beyond what you need to prepare for and hold the session, '
        + 'unless the Founder agrees in writing on the platform.',
    },
    {
      heading: 'Keep it on the platform',
      body: 'Talk to Founders through ValWithProof and the meeting room it opens. Do not ask for a '
        + 'Founder’s personal contact details before a meeting is confirmed, and do not move the '
        + 'relationship off the platform to avoid these obligations or the platform’s fees.',
    },
    {
      heading: 'Records',
      body: 'You agree that ValWithProof records when you sign this agreement, when you confirm it '
        + 'for a meeting, booking or idea, and when you open a Founder’s brief, idea, files or '
        + 'meeting room. The Founder can see those records for their own ideas and meetings.',
    },
    {
      heading: 'Breach',
      body: 'A Founder can report a suspected breach from the platform. ValWithProof may suspend '
        + 'your listing while it investigates, cancel and fully refund your upcoming sessions, and '
        + 'remove you from the platform. This does not limit any remedy the Founder has against you '
        + 'under law.',
    },
    {
      heading: 'How long it lasts',
      body: 'These obligations continue for three years after your last session with that Founder, '
        + 'and for as long as the information remains a trade secret. They survive the closing of '
        + 'your account.',
    },
  ],
};

/* ═══════════════════════════════════════════════════════════════ privacy ══ */

export const PRIVACY_POLICY = {
  id: 'privacy',
  version: '2026-09-16',
  title: 'Privacy Policy',
  lede: `${OPERATOR.platform} is operated by ${OPERATOR.legalName}, ${OPERATOR.constitution} based in `
    + `${OPERATOR.jurisdiction}. This policy describes what personal data the platform collects, why, `
    + 'who it is shared with, and what you can ask us to do with it. It applies to '
    + `${OPERATOR.site} and every account on it.`,
  clauses: [
    {
      heading: 'What we collect',
      body: 'Account details you give us: your name, email address, phone number, and — for '
        + 'mentors — your professional profile, LinkedIn and website links, photograph, session '
        + 'price and availability. Content you create: the ideas and briefs founders write, '
        + 'messages between founders and mentors, files either side attaches, session notes and '
        + 'ratings. Verification documents: a government-issued identity document, where a mentor '
        + 'chooses to send one. Payout details: the UPI ID and account name a mentor gives us so '
        + 'that we can pay them, and optionally the last four digits of a PAN. Technical data: IP '
        + 'address, browser type and timestamps, recorded when you sign in or a session is held.',
    },
    {
      heading: 'What we do not store',
      body: 'We never see or store card numbers, CVVs, UPI PINs or netbanking credentials — those '
        + 'go directly to Razorpay and never reach our servers. We do not store mentors’ bank '
        + 'account numbers at all: payouts are sent to a UPI ID, which is an address rather than a '
        + 'credential, and where older records hold bank details we retain only the last four '
        + 'digits and the IFSC. We do not sell personal data to anyone, and we do not use it for '
        + 'advertising.',
    },
    {
      heading: 'Why we use it',
      body: 'To create and secure your account; to match founders with mentors and run the '
        + 'sessions they book; to take payment and pay mentors out; to verify that a listed mentor '
        + 'is who they say they are; to notify you about your own bookings and messages; to '
        + 'investigate disputes and misuse; and to meet legal, tax and accounting obligations.',
    },
    {
      heading: 'Who it is shared with',
      body: 'With the other party to a session — a founder and the mentor they book see each '
        + 'other’s name, photograph, and everything either of them writes or attaches in that '
        + 'conversation. With our processors, and only for what they do: Razorpay (payments, '
        + 'refunds and payouts), Supabase (database), Render and Vercel (hosting), Google (the '
        + 'Meet room a session is held in, which is the mentor’s own), and an email provider for '
        + 'notifications. With authorities, where the law requires it. Identity documents are '
        + 'shared with nobody: they are visible only to the mentor who sent one and to '
        + 'ValWithProof administrators.',
    },
    {
      heading: 'Where it is kept, and for how long',
      body: 'Data is stored on servers operated by our hosting and database providers, which may '
        + 'be outside India. We keep account and session records for as long as your account is '
        + 'open. Payment, refund and payout records are kept for at least eight years after the '
        + 'transaction, as tax law requires, and survive the closing of an account. Identity '
        + 'documents are kept only while they are needed for verification and are deleted when a '
        + 'mentor withdraws one or their account is closed.',
    },
    {
      heading: 'Security',
      body: 'Traffic is encrypted in transit. Passwords are stored hashed and are never readable, '
        + 'by us or by anybody else. Uploaded files are served only to the people party to the '
        + 'conversation they belong to, and are checked on upload rather than trusted by their '
        + 'file name. A mentor cannot read a founder’s brief, idea, files or meeting room until they '
        + 'have signed the Mentor Confidentiality Agreement and confirmed it for that founder, and a '
        + 'founder’s email address is shown to a mentor only once a meeting is confirmed. Each of '
        + 'those confirmations and openings is written to an access record the founder can see for '
        + 'their own ideas and meetings. No system is perfectly secure, and we will tell affected '
        + 'users promptly if a breach puts their data at risk.',
    },
    {
      heading: 'Your choices',
      body: `You can see and edit your profile in the product at any time, withdraw an identity `
        + `document yourself, and ask us to correct or delete your personal data by writing to `
        + `${OPERATOR.contactEmail}. We answer within 30 days. Some records — those behind a `
        + 'payment — we are required to keep even after an account is closed, and we will say so '
        + 'rather than delete them quietly.',
    },
    {
      heading: 'Cookies',
      body: 'The platform sets one cookie, which keeps you signed in. It is not used for tracking '
        + 'or advertising, and there are no third-party advertising or analytics cookies. Clearing '
        + 'it signs you out.',
    },
    {
      heading: 'Children',
      body: 'The platform is not intended for anyone under 18, and accounts are not knowingly '
        + 'created for them.',
    },
    {
      heading: 'Changes, and how to reach us',
      body: `We will post any change to this policy on this page with a new date. Questions, `
        + `corrections and data requests: ${OPERATOR.contactEmail}.`,
    },
  ],
};

/* ══════════════════════════════════════════════════════════════ the page ══ */

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESCAPES[c]);

/**
 * One or more documents as a complete HTML page.
 *
 * Self-contained on purpose: inline CSS, no script of any kind, no external
 * request. A page that needs JavaScript to show its own text is a page a
 * compliance crawler reads as empty, and a page that pulls a stylesheet off a
 * CDN is a page that is blank when the CDN is having a day.
 *
 * `docs` is an array so /terms can carry both sets of terms — a founder and a
 * mentor agree to different things, and two pages would mean two URLs to keep
 * alive and one of them always out of date.
 */
export function renderPolicyPage({ title, docs, intro = '', path = '' }) {
  const sections = docs.map((doc) => `
      <section class="doc">
        <h2>${esc(doc.title)}</h2>
        <p class="lede">${esc(doc.lede)}</p>
        ${doc.clauses.map((c) => `<h3>${esc(c.heading)}</h3>
        <p>${esc(c.body)}</p>`).join('\n        ')}
        <p class="ver">Version ${esc(doc.version)}</p>
      </section>`).join('\n');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} · ${esc(OPERATOR.platform)}</title>
<meta name="description" content="${esc(title)} for ${esc(OPERATOR.platform)}, ${esc(OPERATOR.site)}.">
${path ? `<link rel="canonical" href="${esc(OPERATOR.site + path)}">` : ''}
<link rel="icon" href="/favicon.png">
<style>
:root{--ink:#0A0A0A;--ink2:#404040;--muted:#737373;--line:#E5E5E5;--brand:#171717;
  --brand-700:#171717;--panel:#fff;--bg:#FFFFFF}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);
  font:15px/1.65 "Geist",-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}
.wrap{max-width:760px;margin:0 auto;padding:34px 22px 80px}
header{display:flex;align-items:center;gap:11px;margin-bottom:26px}
.mark{width:32px;height:32px;border-radius:8px;background:var(--brand);color:#fff;
  display:flex;align-items:center;justify-content:center;font-weight:800;font-size:14px;
  letter-spacing:-.5px;flex:none}
header a{color:var(--ink);text-decoration:none;font-weight:700;font-size:15px}
h1{font-size:27px;letter-spacing:-.6px;margin:0 0 6px}
.sub{color:var(--muted);font-size:13.5px;margin:0 0 26px}
.doc{background:var(--panel);border:1px solid var(--line);border-radius:14px;box-shadow:0 1px 3px rgba(0,0,0,.08);
  padding:24px 26px;margin-bottom:20px}
h2{font-size:19px;letter-spacing:-.4px;margin:0 0 8px}
h3{font-size:14.5px;margin:20px 0 5px;color:var(--brand-700)}
p{margin:0 0 10px;color:var(--ink2)}
.lede{font-size:14px;color:var(--ink);border-left:3px solid #16B8B0;
  padding-left:12px;margin-bottom:4px}
.ver{margin-top:20px;padding-top:12px;border-top:1px solid var(--line);
  color:var(--muted);font-size:12px}
footer{color:var(--muted);font-size:12.5px;line-height:1.8;margin-top:30px}
footer a{color:var(--brand-700)}
nav{margin-bottom:22px;font-size:13px}
nav a{color:var(--brand-700);margin-right:16px}
@media(prefers-color-scheme:dark){
  :root{--ink:#FAFAFA;--ink2:#D4D4D4;--muted:#A3A3A3;--line:rgba(255,255,255,.1);--panel:#0A0A0A;--bg:#0A0A0A;--brand:#FAFAFA;--brand-700:#FAFAFA}
  .mark{color:#171717}
}
</style>
</head>
<body>
<div class="wrap">
<header>
  <span class="mark">V</span>
  <a href="/">${esc(OPERATOR.platform)}</a>
</header>

<h1>${esc(title)}</h1>
<p class="sub">Last updated ${esc(docs[0].version)} · ${esc(OPERATOR.platform)} is operated by
  ${esc(OPERATOR.legalName)}, ${esc(OPERATOR.constitution)} based in ${esc(OPERATOR.jurisdiction)}.</p>

<nav>
  <a href="/terms">Terms &amp; Conditions</a>
  <a href="/privacy">Privacy Policy</a>
  <a href="/">Home</a>
</nav>
${intro ? `<p>${esc(intro)}</p>` : ''}
${sections}

<footer>
  ${esc(OPERATOR.platform)} · ${esc(OPERATOR.legalName)} (${esc(OPERATOR.constitution)})<br>
  ${esc(OPERATOR.jurisdiction)}<br>
  <a href="mailto:${esc(OPERATOR.contactEmail)}">${esc(OPERATOR.contactEmail)}</a> ·
  <a href="${esc(OPERATOR.site)}">${esc(OPERATOR.site)}</a><br>
  <a href="${esc(OPERATOR.linkedin)}" rel="noopener">LinkedIn</a> ·
  <a href="${esc(OPERATOR.instagram)}" rel="noopener">Instagram</a>
</footer>
</div>
</body>
</html>
`;
}

/** The two pages the product publishes. */
export const termsPage = () => renderPolicyPage({
  title: 'Terms & Conditions',
  path: '/terms',
  docs: [FOUNDER_TERMS, MENTOR_TERMS, MENTOR_NDA],
  intro: 'Founders and mentors agree to different things, so both sets of terms are on this page, '
    + 'followed by the confidentiality agreement every mentor signs before reading a founder’s idea. '
    + 'You are asked to accept the one that applies to you when you first use the platform, and '
    + 'again whenever the version changes.',
});

export const privacyPage = () => renderPolicyPage({
  title: 'Privacy Policy',
  path: '/privacy',
  docs: [PRIVACY_POLICY],
});
