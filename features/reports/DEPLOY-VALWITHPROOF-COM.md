# Deploying ValWithProof to www.valwithproof.com on Vercel

Two Vercel projects, deployed **directly from this machine with the Vercel CLI**
— no GitHub connection. Each folder is its own deploy root, so the "Root
Directory" setting in the dashboard is irrelevant here: whatever folder you run
`vercel` from *is* the root.

| Project | Deploy from | Domain |
|---|---|---|
| `valwithproof-backend` (already linked) | `valwithproof\` | `api.valwithproof.com` |
| `valwithproof-frontend` (create) | `valwithproof\frontend\` | `www.valwithproof.com` (apex redirects to it) |

Trade-off of skipping GitHub: no automatic deploy on push and no per-branch
preview URLs. Every release is a manual `vercel --prod` from your machine, and
whatever is on disk at that moment is what ships — including uncommitted edits.

Uploads are kept small by `.vercelignore` in each folder (`venv/`, `data/`,
`frontend/` for the backend; `node_modules/`, `dist/` for the frontend).
Without those you would push ~1.2 GB on every deploy.

Order matters: backend first, then frontend, then point CORS back at the
frontend. The frontend inlines `VITE_API_URL` **at build time**, so it cannot be
built until the backend domain exists.

---

## 0. Before anything is publicly reachable

**Rotate the exposed keys.** The Supabase `service_role` key, the JWT secret and
a Razorpay secret were committed in `.env.example` files. See `DEPLOYMENT.md` §1.

**Export, verify and upload the slim index** — the backend fetches it from
Supabase Storage at cold start and will boot into a degraded state without it:

```powershell
cd "C:\Users\sunny\Downloads\Report - valwithproof\valwithproof"
.\venv\Scripts\Activate.ps1
pip install -r requirements-build.txt
python scripts/export_serving_index.py
python scripts/parity_check.py          # MUST pass — a failure is a deploy blocker
python scripts/upload_index.py --force
```

`parity_check.py` failing does not crash anything; it means the served
similarity scores no longer match the thresholds in `config.py`. Do not skip it.

---

## 1. Backend project (CLI)

Install and sign in once:

```powershell
npm i -g vercel
vercel login
vercel whoami          # should print your account/team
```

`.vercel/project.json` already links `valwithproof\` to `valwithproof-backend`,
so no `vercel link` is needed. Framework preset is Other; Python 3.12 comes from
`.python-version` and the entrypoint `api.index:app` from `pyproject.toml`.

Set the environment variables — either paste them in the dashboard, or from the
CLI (it prompts for the value, so nothing lands in your shell history):

```powershell
cd "C:\Users\sunny\Downloads\Report - valwithproof\valwithproof"
vercel env add SUPABASE_URL production
vercel env add SUPABASE_ANON_KEY production
vercel env add SUPABASE_SERVICE_ROLE_KEY production
vercel env add SUPABASE_JWT_SECRET production
vercel env add RAZORPAY_KEY_ID production
vercel env add RAZORPAY_KEY_SECRET production
vercel env add RAZORPAY_WEBHOOK_SECRET production
vercel env add CORS_ORIGINS production
vercel env add CORS_ORIGIN_REGEX production
vercel env add ANON_VALIDATIONS production
```

Then deploy:

```powershell
vercel --prod
```

The values:

```
SUPABASE_URL                https://<project-ref>.supabase.co
SUPABASE_ANON_KEY           <anon-public-key>
SUPABASE_SERVICE_ROLE_KEY   <rotated service-role key>
SUPABASE_JWT_SECRET         <rotated JWT secret>
RAZORPAY_KEY_ID             <live or test key id>
RAZORPAY_KEY_SECRET         <rotated secret>
RAZORPAY_WEBHOOK_SECRET     <set when creating the webhook, step 5>
CORS_ORIGINS                https://www.valwithproof.com,https://valwithproof.com
CORS_ORIGIN_REGEX           https://.*\.vercel\.app
ANON_VALIDATIONS            1
```

`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are needed at **runtime** here
(not build time as on Render) — the index fetch happens inside the function.

Check `https://<backend>.vercel.app/api/health` when it finishes. It should
report the index as loaded. The first request is slow (~190 MB download into
`/tmp`); later requests to the same instance are not.

---

## 2. Frontend project (CLI)

A separate project. Run from the frontend folder and let the CLI create it:

```powershell
cd "C:\Users\sunny\Downloads\Report - valwithproof\valwithproof\frontend"
vercel link
```

Answer: link to existing project → **no**; project name → `valwithproof-frontend`;
directory → `./` (you are already inside it — do **not** point it at the repo
root). Vercel auto-detects Vite; `vercel.json` here supplies the build command,
SPA rewrite and security headers.

```powershell
vercel env add VITE_API_URL production
vercel env add VITE_SUPABASE_URL production
vercel env add VITE_SUPABASE_ANON_KEY production
vercel --prod
```

Values:

```
VITE_API_URL            https://api.valwithproof.com
VITE_SUPABASE_URL       https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY  <anon-public-key>
```

These are inlined into the bundle at build time. Editing them in the dashboard
does nothing until you **redeploy**. Only public values belong here.

---

## 3. Domains and DNS

### In Vercel

From the CLI, run each from inside the matching folder:

```powershell
cd "C:\Users\sunny\Downloads\Report - valwithproof\valwithproof"
vercel domains add api.valwithproof.com

cd frontend
vercel domains add www.valwithproof.com
vercel domains add valwithproof.com
```

Or in the dashboard: backend project → Settings → Domains → `api.valwithproof.com`;
frontend project → `www.valwithproof.com`, then `valwithproof.com` set to
**Redirect to www.valwithproof.com (308)**. The apex redirect has to be set in
the dashboard — the CLI adds the domain but not the redirect.

### At your registrar

Vercel shows the exact values on each domain's row — **use those**, especially
the CNAME, which is now project-specific (something like
`d1d4fc829fe7bc7c.vercel-dns-017.com`, not the old shared `cname.vercel-dns.com`).

| Type | Name / Host | Value | TTL |
|---|---|---|---|
| A | `@` | `76.76.21.21` (or whatever the dashboard shows) | Auto / 3600 |
| CNAME | `www` | the value shown on the frontend project | Auto / 3600 |
| CNAME | `api` | the value shown on the backend project | Auto / 3600 |

Notes:

- Delete any existing A/CNAME on `@`, `www` or `api` first — conflicting records
  are the usual cause of a domain stuck on "Invalid Configuration".
- Do not add a trailing dot or the full domain in the Host field unless your
  registrar requires it (GoDaddy wants `www`, some others want
  `www.valwithproof.com`).
- Propagation is usually minutes. Vercel issues the TLS certificate
  automatically once the records resolve.
- If you later move DNS to Cloudflare, set those records to **DNS only** (grey
  cloud) or SSL mode **Full (strict)** — proxied + Flexible causes a redirect loop.

---

## 4. Redeploy in this order

```powershell
cd "C:\Users\sunny\Downloads\Report - valwithproof\valwithproof"
vercel --prod          # picks up CORS_ORIGINS with the real domain

cd frontend
vercel --prod          # bakes VITE_API_URL=https://api.valwithproof.com into the bundle
```

Skipping the second one leaves the live site calling `localhost:8000`.
Env-var changes never apply to an existing deployment — the CLI has no
"redeploy with new env" shortcut, you just deploy again.

---

## 5. Third-party callbacks

**Supabase** → Authentication → URL Configuration:

- Site URL: `https://www.valwithproof.com`
- Redirect URLs: `https://www.valwithproof.com/**`, plus
  `https://*.vercel.app/**` if you want preview deploys to sign in.

Confirmation emails point at the Site URL, so leaving it as localhost breaks
signup for real users.

**Razorpay** → Settings → Webhooks:

- URL: `https://api.valwithproof.com/api/billing/webhook`
- Secret: the same string as `RAZORPAY_WEBHOOK_SECRET` on the backend
- Events: the payment events used by `api/billing.py`

---

## 6. Verify

```
https://api.valwithproof.com/api/health     → index loaded, no error string
https://www.valwithproof.com                → loads, team grid shows 7 people
https://valwithproof.com                    → 308 redirect to www
```

Then run one real validation from the UI and watch the backend function logs.
A CORS error in the browser console means `CORS_ORIGINS` is wrong or the backend
was not redeployed after changing it. A call to `localhost:8000` in the Network
tab means the frontend was not rebuilt after setting `VITE_API_URL`.

---

## Known cost of this target

Cold starts. The first request to a new instance downloads ~190 MB from Supabase
Storage into `/tmp` (512 MB limit, fits) and loads it (~526 MB RSS, under the
2 GB Hobby limit). Warm requests pay nothing. If it becomes a real complaint the
fix is moving retrieval into Supabase pgvector, not tuning `api/index.py`.
Render (`render.yaml`, $25/mo) has no cold start and still works unchanged.
