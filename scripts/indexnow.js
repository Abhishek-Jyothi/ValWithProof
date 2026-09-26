/* ─────────────────────────────────────────────────────────────────────────
   Tell IndexNow (Bing, Yandex, Seznam, Naver) that the public pages changed.

     npm run seo:ping

   Run it after a deploy that changed the home page, terms or privacy. The
   key file it points at is written into dist/ by scripts/build.js, so the
   deploy has to be live first. Google does not use IndexNow: for Google,
   submit the sitemap once in Search Console and it re-reads it on its own.
   ───────────────────────────────────────────────────────────────────────── */
import { INDEXNOW_KEY, SITE } from './seo-config.js';

const HOST = new URL(SITE).host;

const sitemap = await (await fetch(`${SITE}/sitemap.xml`)).text();
const urlList = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
if (!urlList.length) { console.error('  sitemap.xml has no URLs — is the deploy live?'); process.exit(1); }

const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'content-type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host: HOST, key: INDEXNOW_KEY, keyLocation: `${SITE}/${INDEXNOW_KEY}.txt`, urlList }),
});
console.log(`  IndexNow answered ${res.status} for ${urlList.length} URLs`
  + (res.status === 200 || res.status === 202 ? ' — accepted.' : ` — ${await res.text()}`));
process.exit(res.ok ? 0 : 1);
