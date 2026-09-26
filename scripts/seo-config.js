/* Shared by scripts/build.js and scripts/indexnow.js — importing build.js
   would run a build, so the two constants they both need live here. */

/* The host the site actually answers on: Vercel 308-redirects the apex to www. */
export const SITE = 'https://www.valwithproof.com';

/* IndexNow key. Public by design — it is served at /<key>.txt to prove this
   site owns it. */
export const INDEXNOW_KEY = 'b7f3c9e2a41d4f6e8c05d7a9e3b1f264';
