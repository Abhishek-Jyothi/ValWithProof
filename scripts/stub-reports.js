/* ─────────────────────────────────────────────────────────────────────────
   A stand-in Reports engine.

   Reports is the one engine the supervisor can address REMOTELY — it health-
   checks VWP_REPORTS_ORIGIN rather than spawning a process (see the `remote`
   branch in gateway/supervisor.js) — which makes it the only engine a test
   can put behind the real supervisor → callEngine → summarise → store path
   without installing anything. The real one wants Python and a ~190 MB
   index; this one is forty lines and answers instantly.

   It serves exactly the two paths the gateway asks it for:

     GET  /api/health      what the supervisor polls to call a remote ready
     POST /api/validate    what gateway/journey.js posts the idea to

   The payload's SHAPE is the real engine's. Every field below is read by
   summariseScore in gateway/journey.js, so a stub answering with something
   else would prove the plumbing and nothing about the summary. Nothing in it
   quotes the idea it was sent, which is what lets the admin suite assert that
   a founder's words never reach an operator.

     node scripts/stub-reports.js            on 8159
     node scripts/stub-reports.js 8199       or wherever
   ───────────────────────────────────────────────────────────────────────── */

import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const VALIDATION = {
  report_id: 'a1b2c3d4e5f6',
  score: {
    total: 68.4,
    band: 'Promising',
    recommendation: 'Narrow it to one city and one clinic partner before building anything.',
    confidence: 0.72,
    idea_too_vague: false,
    components: [
      { label: 'Market size', score: 71.2 },
      { label: 'Competition', score: 58.5 },
      { label: 'Execution risk', score: 63.0 },
    ],
  },
  comparables: [
    { startup_name: 'Petto', sub_industry: 'Pet care', country: 'India', founded_year: 2019, status: 'operating' },
    { startup_name: 'VetOnCall', sub_industry: 'Telehealth', country: 'India', founded_year: 2020, status: 'acquired' },
    { startup_name: 'Pawtal', sub_industry: 'Pet care', country: 'Singapore', founded_year: 2018, status: 'closed' },
  ],
  risks: ['Veterinarian supply outside the metros', 'Prescription delivery is regulated'],
  next_steps: ['Talk to ten clinics', 'Price one consultation end to end'],
  index: { n_records: 278288 },
};

/** An unstarted server. The caller listens, so the port is the caller's. */
export function createReportsStub(payload = VALIDATION) {
  return createServer((req, res) => {
    if (req.url.startsWith('/api/validate')) {
      /* Drained rather than ignored: an unread request body leaves the socket
         half-written and the next request on it never arrives. */
      req.on('data', () => {});
      req.on('end', () => {
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify(payload));
      });
      return;
    }
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end('{"status":"ready"}');
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.REPORTS_STUB_PORT || process.argv[2] || 8159);
  createReportsStub().listen(port, '127.0.0.1', () => {
    console.log(`  stand-in Reports engine on http://127.0.0.1:${port}`);
  });
}
