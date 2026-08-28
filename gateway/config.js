/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — service registry.

   The four features are vendored under features/ EXACTLY as they were built.
   Not one line of their source is edited. Everything below configures them
   from the outside, using only the environment variables and CLI flags each
   project already supports:

     Reports      api/main.py reads --port from uvicorn; frontend/vite.config.js
                  already proxies /api -> 127.0.0.1:8000, so the API keeps 8000.
     Prototypes   app/server.js   -> `const PORT = Number(process.env.PORT || 4000)`
     APIs         server/src/config.ts -> `num('PORT', 4000)`; web reads
                  import.meta.env.VITE_API_BASE_URL (Vite forwards prefixed
                  process.env vars through loadEnv).
     Experts      server/config.js -> `Number(process.env.PORT) || 3000`

   If a port is taken on your machine, change it here or in .env. Nothing
   inside features/ needs to know.
   ───────────────────────────────────────────────────────────────────────── */

import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync, readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';

const here = dirname(fileURLToPath(import.meta.url));
export const ROOT = join(here, '..');
export const FEATURES = join(ROOT, 'features');
/* ── which copy of the shell is served ────────────────────────────────────
   `shell/` is the source: three portals that compile their own JSX in the
   browser, with a 2.8 MB compiler loaded ahead of them. That is a good way to
   author them and a bad way to serve them — see scripts/build.js.

   `dist/` is the same product with that compilation already done. When it is
   there it wins, which makes `npm run build` the whole of the difference
   between a development server and a production one. When it is not, nothing
   changes and nothing has to be built to run this locally.

   Deliberately decided once, here, rather than per-request: a server that
   checks the filesystem on every static hit is a server whose behaviour
   changes halfway through a deploy. */
const BUILT = join(ROOT, 'dist');
export const SHELL_SOURCE = join(ROOT, 'shell');
export const SHELL_IS_BUILT = existsSync(join(BUILT, 'portals'));
export const SHELL = SHELL_IS_BUILT ? BUILT : SHELL_SOURCE;

/* ---------------------------------------------------------------- .env ---- */
/* A three-line reader rather than a dependency. Same precedence as dotenv:
   a variable already present in the real environment always wins. */
function loadEnv() {
  const file = join(ROOT, '.env');
  if (!existsSync(file)) return;
  for (const raw of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq < 0) continue;
    const key = line.slice(0, eq).trim();
    const value = line.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
    if (process.env[key] === undefined) process.env[key] = value;
  }
}
loadEnv();

const num = (key, fallback) => Number(process.env[key]) || fallback;

/* This product's own name for its port is GATEWAY_PORT, and that stays the
   one that wins — it is what .env, the docs and the Experts child process all
   say. But a PaaS does not read our documentation: Render, Railway, Fly and
   Heroku each assign a port and pass it as PORT, and a server that ignores it
   listens where nobody is routing. So PORT is a FALLBACK, never an override:
   set GATEWAY_PORT and you get it; set neither and 8080 stands. */
export const GATEWAY_PORT = num('GATEWAY_PORT', num('PORT', 8080));

/* Loopback by default, which is right on a laptop and wrong on a server — a
   container that binds 127.0.0.1 accepts nothing from outside itself, and the
   platform's health check reads that as a dead deploy.

   HOST always wins where it is set, so `HOST=0.0.0.0` is still the explicit
   answer and the Docker image says it out loud. What changed is the default
   when it is NOT set: a platform-assigned PORT means we are in a container
   somebody else is routing to, and loopback is never the right answer there.
   A laptop has no PORT and stays on loopback, which is the whole point of the
   default. */
export const HOST = process.env.HOST || (process.env.PORT ? '0.0.0.0' : '127.0.0.1');

/* Where this install answers from the outside, for the handful of places that
   need an absolute URL — a calendar invitation, a link somebody pastes into a
   chat. Everything inside the product uses relative paths and does not care.
   Left empty, absolute URLs are built from the request's own Host header,
   which is right far more often than a hardcoded localhost was. */
export const PUBLIC_URL = (process.env.PUBLIC_URL || '').replace(/\/$/, '');

/* State the gateway writes: the mentor registry and meetings. Configurable
   because most hosts give you a container with a filesystem that is thrown
   away on every deploy, and "your verified mentors vanished" is not a thing to
   discover in production. Mount a volume here. */
export const DATA_DIR = process.env.VWP_DATA_DIR || join(ROOT, 'data');
export const PYTHON = process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3');

/* ── Google Meet ──────────────────────────────────────────────────────────

   This was VWP_JITSI_DOMAIN, naming a Jitsi server the meeting room embedded.
   Google Meet cannot be embedded — meet.google.com refuses to be put in a
   frame — so the video is a tab of its own and there is no conference server
   for this product to name. What it holds instead is credentials to ONE Google
   account, under which it creates real Meet rooms through the official API.

   Three variables, and they travel together. Two out of three is not a partial
   configuration, it is a misconfiguration that will look fine at boot and fail
   at the first founder who presses a button — so `missing` is computed here
   and reported by /api/google/status and the admin console rather than
   discovered later.

   Deliberately NOT validated by throwing at boot: a deploy that only wants the
   mentor-pastes-their-own-link path (which still works, unchanged) should not
   be prevented from starting by variables it does not use.

   The client secret is read here and never leaves the server. Nothing in
   shell/ or features/ imports this file.

   Setting all three up is five minutes in Google Cloud; docs/GOOGLE-MEET.md
   is the click-by-click, and `npm run google:doctor` proves it works against
   your actual account rather than against the documentation. */
const googleEnv = {
  clientId: (process.env.GOOGLE_CLIENT_ID || '').trim(),
  clientSecret: (process.env.GOOGLE_CLIENT_SECRET || '').trim(),
  redirectUri: (process.env.GOOGLE_REDIRECT_URI || '').trim()
    /* A sensible default so the common deploy sets two variables rather than
       three — but only when PUBLIC_URL is known, because guessing an origin
       here produces a redirect_uri_mismatch that reads like a Google problem
       and is ours. */
    || (PUBLIC_URL ? `${PUBLIC_URL}/api/google/callback` : ''),
};

const googleMissing = Object.entries({
  GOOGLE_CLIENT_ID: googleEnv.clientId,
  GOOGLE_CLIENT_SECRET: googleEnv.clientSecret,
  GOOGLE_REDIRECT_URI: googleEnv.redirectUri,
}).filter(([, v]) => !v).map(([k]) => k);

export const GOOGLE = {
  ...googleEnv,
  missing: googleMissing,
  configured: googleMissing.length === 0,
};

/* Which of the six feature processes to start. Unset means all six, exactly as
   before — this exists for the deploy where the meeting system is the product
   being shipped and Python, Vite and a 209 MB search index are not in the
   image. `none` starts nothing; a comma list starts what it names. A service
   that is switched off reports itself off rather than pretending to be up. */
const SERVICE_FILTER = (process.env.VWP_SERVICES ?? '').trim();
export const SERVICE_IDS = SERVICE_FILTER
  ? (SERVICE_FILTER.toLowerCase() === 'none' ? [] : SERVICE_FILTER.split(',').map((s) => s.trim()).filter(Boolean))
  : null;   // null = every service, the default
export const serviceEnabled = (id) => SERVICE_IDS === null || SERVICE_IDS.includes(id);

/* A shared secret for the one write a feature makes back to the gateway — the
   Experts server records a delivered session against a verified mentor's
   count. That route is otherwise administrator-only now, and a feature is not
   an administrator, so it proves it is the product itself with this token
   instead. Generated per boot when unset; the same value is handed to the
   Experts process below, so the two always agree without anybody configuring
   anything. Set it in .env to keep it stable across restarts. */
export const INTERNAL_TOKEN = process.env.VWP_INTERNAL_TOKEN || randomBytes(24).toString('hex');

export const PORTS = {
  reportsApi:   num('REPORTS_API_PORT', 8000),   // pinned: the Reports Vite proxy targets it
  reportsWeb:   num('REPORTS_WEB_PORT', 5191),
  prototypes:   num('PROTOTYPES_PORT', 4010),
  apisServer:   num('APIS_SERVER_PORT', 4020),
  apisWeb:      num('APIS_WEB_PORT', 5192),
  experts:      num('EXPERTS_PORT', 3010),
};

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

/* ── the APIs engine, compiled or not ─────────────────────────────────────

   On a laptop this feature is two Vite/tsx dev servers, and that is right: it
   is what `npm run dev` in features/apis was built to be, and it reloads.

   In the image it is neither. The Dockerfile compiles all three workspaces in
   a builder stage and ships only the output — server/dist, packages/shared/
   dist and web/dist — so the server is `node dist/index.js` and the UI is a
   directory of files with no process behind it at all.

   Same switch as SHELL_IS_BUILT above, and the same rule: if the build output
   is there it wins, and nothing has to be configured to get the development
   behaviour back. A dev server is a development tool; the reason APIs was
   left out of the deployed image for so long is that shipping one is not a
   deployment. */
/* ── Reports, which is two different problems ─────────────────────────────

   Its UI is a Vite React app with two dependencies, and builds to 170 kB of
   static files. Its engine is Python holding a ~190 MB search index in
   memory. Those belong in different places, and treating them as one feature
   is why neither shipped: the whole of Reports was excluded from this image
   because half of it could not fit.

   So the UI is compiled into this image like the APIs one, and the engine is
   somebody else's origin. VWP_REPORTS_ORIGIN names it — a Render service, a
   machine on a LAN, a laptop over a tunnel; the gateway does not care, it
   proxies and it probes. Unset, everything below is exactly as it was: the
   local uvicorn process and the local dev server, which is what a laptop
   with the index and the dependencies should still get. */
export const REPORTS_ORIGIN = (process.env.VWP_REPORTS_ORIGIN || '').trim().replace(/\/+$/, '');
export const REPORTS_WEB_DIST = join(FEATURES, 'reports', 'frontend', 'dist');
export const REPORTS_WEB_BUILT = existsSync(join(REPORTS_WEB_DIST, 'index.html'));

const APIS = join(FEATURES, 'apis');
export const APIS_WEB_DIST = join(APIS, 'web', 'dist');
export const APIS_SERVER_BUILT = existsSync(join(APIS, 'server', 'dist', 'index.js'));
export const APIS_WEB_BUILT = existsSync(join(APIS_WEB_DIST, 'index.html'));

/**
 * One entry per process the gateway supervises.
 *
 *   ui      the origin the app shell frames for this feature
 *   health  a GET that proves the process is really answering, not just up
 *   needs   what must be installed before it can boot (surfaced in the UI
 *           instead of failing silently)
 */
export const SERVICES = [
  {
    id: 'reports-api',
    feature: 'reports',
    label: 'Reports engine',
    kind: 'api',
    /* When this is set the engine is not ours to start: the supervisor probes
       the URL instead of spawning anything, and the proxy dials it instead of
       loopback. `cmd`, `args`, `cwd` and `needs` below are the local path and
       are ignored while it is set — kept rather than branched away, because a
       laptop with the index still runs exactly that. */
    remote: REPORTS_ORIGIN || null,
    cwd: join(FEATURES, 'reports'),
    cmd: PYTHON,
    args: ['-m', 'uvicorn', 'api.main:app', '--host', '127.0.0.1', '--port', String(PORTS.reportsApi)],
    port: PORTS.reportsApi,
    health: '/api/health',
    needs: { file: 'requirements.txt', hint: 'pip install -r features/reports/requirements.txt' },
    note: 'Serves the validation pipeline. Needs the ~500 MB index in features/reports/data to score ideas; without it the API still boots and reports its own state on /api/health.',
  },
  {
    id: 'reports-web',
    feature: 'reports',
    label: 'Reports UI',
    kind: 'ui',
    cwd: join(FEATURES, 'reports', 'frontend'),
    cmd: npm,
    /* --host 127.0.0.1 is not cosmetic. Vite's default host is `localhost`,
       and on Windows that often resolves to ::1 first, so the dev server ends
       up listening on IPv6 only while everything checking on it asks 127.0.0.1
       and hears nothing. Binding explicitly removes the ambiguity. */
    /* `--base` is Vite's own flag and this is the whole trick behind the
       proxy: the dev server emits asset URLs already prefixed with the path
       the gateway serves it at, so nothing has to be rewritten in flight.
       VITE_API_URL points the app at the gateway's own proxy of the Python
       API rather than at Vite's internal one, which never sees a prefixed
       path and would not match it. */
    args: ['run', 'dev', '--', '--port', String(PORTS.reportsWeb), '--strictPort',
           '--host', '127.0.0.1', '--base', '/f/reports/'],
    env: { VITE_API_URL: '/f/reports-api' },
    port: PORTS.reportsWeb,
    health: '/',
    needs: { dir: 'node_modules', hint: 'npm install --prefix features/reports/frontend' },
  },
  {
    id: 'prototypes',
    feature: 'prototypes',
    label: 'Prototype generator',
    kind: 'ui',
    cwd: join(FEATURES, 'prototypes'),
    cmd: 'node',
    args: ['app/server.js'],
    env: { PORT: String(PORTS.prototypes) },
    port: PORTS.prototypes,
    health: '/api/examples',
    note: 'Zero dependencies and no build step, exactly as shipped. Serves its own UI and API on one port.',
  },
  {
    id: 'apis-server',
    feature: 'apis',
    label: 'API engine',
    kind: 'api',
    cwd: APIS,
    cmd: APIS_SERVER_BUILT ? 'node' : npm,
    args: APIS_SERVER_BUILT ? ['server/dist/index.js'] : ['run', 'dev:server'],
    /* NO LANGUAGE MODEL, ANYWHERE IN THIS PRODUCT.

       The API engine is the only one of the four that can use one: given a
       key it writes nicer prose in its explanations. It never affected a
       single score — the ranking is deterministic, from the bundled
       catalogue — so what a key bought was phrasing.

       This product does not buy phrasing. Blanked here rather than merely
       left unset, because "unset" is a property of the operator's shell:
       anyone with OPENAI_API_KEY exported for something else would have had
       it inherited by this child process and silently started making network
       calls on their account. Emptied explicitly, that cannot happen — and
       the feature already falls back to deterministic extraction, which is
       the path it takes here always.

       This is also what makes the product's name honest. Nothing it tells you
       came from a model that might have made it up. */
    env: {
      PORT: String(PORTS.apisServer),
      CORS_ORIGINS: '*',
      LLM_API_KEY: '', OPENAI_API_KEY: '', LLM_ENABLED: 'false',
      /* AND NO DATABASE EITHER, for exactly the same reason.

         This engine reads its catalogue from Postgres when it can see
         SUPABASE_URL and a service key, and from the catalogue compiled into
         its own source when it cannot. The gateway has both variables set —
         it uses them for authentication and for state-sync — and a child
         inherits its parent's environment, so the first deploy that started
         this engine had it reach for tables that were never created and
         refuse to start:

             PGRST205: Could not find the table 'public.apis_with_capabilities'

         The bundled catalogue is the intended path here regardless: 780 APIs
         across 12 categories, deterministic, no round trip and nothing to
         provision. Blanked rather than left to chance, because "unset" was a
         property of the shell the gateway happened to be started in.

         To use the Postgres catalogue instead, run the migrations and seed in
         features/apis/db/ and delete these two lines. */
      SUPABASE_URL: '', SUPABASE_SERVICE_ROLE_KEY: '',
    },
    port: PORTS.apisServer,
    health: '/health',
    note: APIS_SERVER_BUILT
      ? 'Compiled at image build time. 780 APIs across 12 categories, held in memory; no database, no key, nothing to reach.'
      : null,
    /* packages/shared is the single source of wire types for both the server
       and its UI, and both import it from dist/. The project's own `dev`
       script builds it first; `dev:server` on its own does not, so the build
       is a precondition here rather than a silent module-not-found. */
    needs: APIS_SERVER_BUILT
      ? null
      : { file: 'packages/shared/dist/index.js', hint: 'npm run setup   (or: npm install && npm run build:shared, in features/apis)' },
  },
  {
    id: 'apis-web',
    feature: 'apis',
    label: 'API engine UI',
    kind: 'ui',
    cwd: join(FEATURES, 'apis'),
    cmd: npm,
    args: ['run', 'dev', '-w', '@vwp/web', '--', '--port', String(PORTS.apisWeb), '--strictPort',
           '--host', '127.0.0.1', '--base', '/f/apis/'],
    /* A path, not an origin. It used to be http://localhost:4020, which is an
       instruction to whichever machine the browser is on — fine on a laptop,
       meaningless once anybody else loads the page. */
    env: { VITE_API_BASE_URL: '/f/apis-api' },
    port: PORTS.apisWeb,
    health: '/',
    needs: { file: 'packages/shared/dist/index.js', hint: 'npm run setup   (or: npm install && npm run build:shared, in features/apis)' },
  },
  {
    id: 'experts',
    feature: 'experts',
    label: 'Expert connect',
    kind: 'ui',
    cwd: join(FEATURES, 'experts'),
    cmd: 'node',
    args: ['server/index.js'],
    /* LOG=off is the Experts server's own switch. Without it every health
       probe prints a line and the real messages drown.
       GATEWAY_PORT + VWP_INTERNAL_TOKEN let this one feature address the
       gateway's registry API and prove it is the product when it records a
       delivered session — the single write it is allowed to make there. */
    env: {
      PORT: String(PORTS.experts), HOST: '127.0.0.1', PYTHON, LOG: process.env.LOG || 'off',
      GATEWAY_PORT: String(GATEWAY_PORT), VWP_INTERNAL_TOKEN: INTERNAL_TOKEN,
      /* WHERE THE VERIFIED MENTORS ARE.

         registry.js resolves this from its own location — features/experts/
         server/../../../data/mentors.json — which is the product root on a
         laptop and is /app/data in the container, where nothing writes and
         .dockerignore guaranteed nothing was copied. The gateway had been
         writing verified mentors to /data all along. Two directories, one
         file name, and a founder portal that showed 0 verified mentors while
         the administrator was looking at a verified one.

         Stated from DATA_DIR, which is the same path on a laptop and the
         right one in a container. */
      VWP_MENTOR_REGISTRY: join(DATA_DIR, 'mentors.json'),
      /* And where the engine keeps its own briefs, bookings and threads.
         Only where VWP_DATA_DIR says the filesystem is somebody's mounted
         volume — a laptop keeps features/experts/data exactly as it was, so
         nothing anybody has locally moves. */
      ...(process.env.VWP_DATA_DIR ? { DATA_DIR_OVERRIDE: join(DATA_DIR, 'experts') } : {}),
    },
    port: PORTS.experts,
    health: '/api/health',
    note: 'Reads the live JSON store in features/experts/data — mentors, bookings, threads and pitches came across with it. Meetings are free; nothing here charges for anything.',
  },
  /* A compiled UI has no process, so there is nothing here to start, watch or
     report on. It is served straight off the disk by the gateway — see the
     `dir` rule in PROXY below. */
].filter((spec) => !(spec.id === 'apis-web' && APIS_WEB_BUILT))
 .filter((spec) => !(spec.id === 'reports-web' && REPORTS_WEB_BUILT));

/**
 * Every feature, behind one origin.
 *
 * The shell used to frame `http://localhost:5191`. That is an instruction to
 * the browser, not to this process — so it only ever worked when the browser
 * and the features were the same machine. Deployed, every visitor's browser
 * went looking for a Vite server on their own laptop, and over HTTPS the
 * requests were blocked as mixed content before they even got that far.
 *
 * Now the gateway proxies each feature under a path on its own origin. One
 * port, one certificate, no CORS, no mixed content, and nothing in the browser
 * needs to know a feature is a separate process at all.
 *
 * `strip` is the difference between the two kinds of feature here. The Vite
 * servers are told their base path with `--base` and expect to receive it;
 * the two zero-dependency node servers serve from their own root and would
 * 404 on a prefix they have never heard of.
 *
 * Longest prefix first — `/f/reports-api` has to be tested before `/f/reports`.
 */
export const PROXY = [
  /* The report PDF, on the path the Reports engine itself names.

     `/api/validate` answers with `pdf_url: "/api/report/<id>.pdf"` — a root
     path with no base — and `ScorePanel.jsx` renders it straight into an
     <a href>. On its own Vite server that resolved through the dev proxy and
     the download worked. Framed under the shell it resolves against the
     GATEWAY's origin, where nothing served that path, so every PDF download
     inside the product 404'd. It only ever worked standalone.

     Fixing it in the feature would mean editing ScorePanel.jsx to prepend the
     API base, and that file is inside features/. Serving the path the feature
     already asks for costs one rule here and leaves the manifest intact.

     It stays its own origin path rather than a /f/… one because that is the
     path ScorePanel.jsx builds, and that file is not ours to edit. */
  { prefix: '/api/report',    port: PORTS.reportsApi, remote: REPORTS_ORIGIN || null, strip: false, label: 'Report PDF' },
  { prefix: '/f/reports-api', port: PORTS.reportsApi, remote: REPORTS_ORIGIN || null, strip: true,  label: 'Reports engine' },
  (REPORTS_WEB_BUILT
    ? { prefix: '/f/reports',  dir: REPORTS_WEB_DIST,  strip: true,  label: 'Reports UI' }
    : { prefix: '/f/reports',  port: PORTS.reportsWeb, strip: false, label: 'Reports UI' }),
  { prefix: '/f/prototypes',  port: PORTS.prototypes, strip: true,  label: 'Prototypes' },
  { prefix: '/f/apis-api',    port: PORTS.apisServer, strip: true,  label: 'API engine' },
  /* `dir` rather than `port`: the compiled UI is files, and the gateway serves
     them itself rather than proxying to a dev server that is not running.
     `strip` because the build was given --base=/f/apis/, so the browser asks
     for /f/apis/assets/… and the file is assets/… inside dist. */
  (APIS_WEB_BUILT
    ? { prefix: '/f/apis',    dir: APIS_WEB_DIST,     strip: true,  label: 'API engine UI' }
    : { prefix: '/f/apis',    port: PORTS.apisWeb,    strip: false, label: 'API engine UI' }),
  { prefix: '/f/experts',     port: PORTS.experts,    strip: true,  label: 'Experts' },
];

/**
 * What the app shell frames, in sidebar order.
 *
 * `path` is appended to the origin, for a feature that lives at a hash route
 * inside another one rather than at the root of its own.
 */
export const MODULES = [
  {
    id: 'reports',
    name: 'Reports',
    tagline: 'Validate your startup idea',
    blurb: 'Evidence-backed scoring against 278,288 real records. Comparables, personas, pricing and a downloadable PDF.',
    origin: '/f/reports',
    services: REPORTS_WEB_BUILT ? ['reports-api'] : ['reports-api', 'reports-web'],
  },
  {
    id: 'prototypes',
    name: 'Prototypes',
    tagline: 'Turn your idea into screens',
    blurb: 'A deterministic generator that reads your idea and builds a themed, navigable prototype — then exports it as a runnable React project.',
    origin: '/f/prototypes',
    services: ['prototypes'],
  },
  {
    id: 'apis',
    name: 'APIs',
    tagline: 'Find the APIs you need',
    blurb: 'Your idea, read for the capabilities it implies, matched against a catalogue of 76 APIs across 12 categories.',
    origin: '/f/apis',
    services: APIS_WEB_BUILT ? ['apis-server'] : ['apis-server', 'apis-web'],
  },
  {
    id: 'experts',
    name: 'Experts',
    tagline: 'Ask people who have done it',
    blurb: 'Operators matched on the same brief, ranked on skill, domain depth, reliability and schedule fit. Meetings are free.',
    origin: '/f/experts',
    services: ['experts'],
  },
  {
    /* Its own sidebar entry rather than a tab inside Experts. It lives at a
       hash route in the Experts app because that is where its data and its API
       already are — `path` is what lets a feature be its own destination in
       the product without being its own process. */
    id: 'pitch',
    name: 'Investor Pitch',
    tagline: 'Put it in front of investors',
    blurb: 'Register your idea with your validation report attached. Your contact details stay hidden until you approve a meeting.',
    origin: '/f/experts',
    path: '#/pitch',
    services: ['experts'],
  },
];
