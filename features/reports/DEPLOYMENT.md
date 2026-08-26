# Deploying ValWithProof

Render (API) · Vercel (frontend) · Supabase (Postgres + Auth + index storage) ·
Razorpay (payments)

Work through this in order. Each step ends with something you can verify, because
a broken step 6 is far easier to find when steps 1–5 are known good.

---

## 0. What you're deploying, and what it costs

| Piece | Where | Plan needed | Monthly |
|---|---|---|---|
| FastAPI backend | Render | **Standard** (2 GB) | **$25** |
| React frontend | Vercel | Hobby | $0 |
| Postgres + Auth + index bucket | Supabase | Free | $0 |
| Payments | Razorpay | pay-per-txn | ~2% per transaction |

### Why Standard and not the $7 Starter

Measured, not estimated. With the index loaded the process holds:

```
  dataframe (278,288 rows, text_blob dropped, categoricals)   186 MB
  vectors, float16                                             89 MB
  lexical sparse matrix                                        74 MB
  pandas + numpy + sklearn + scipy imports                    130 MB
  ────────────────────────────────────────────────────────────────────
  steady-state RSS                                          ~526 MB
```

Starter gives 512 MB. The service would be OOM-killed during boot, every boot.
Standard (2 GB) is the smallest instance that fits.

> Already down from **813 MB** — `text_blob` is no longer loaded, vectors stay
> float16, string columns are categoricals, and the pipeline computes its
> similarity vector once instead of three times. Don't undo those without
> re-checking the number.

---

## 1. Rotate the exposed keys — do this first

Until recently `valwithproof/.env.example` and `frontend/.env.example` held real
credentials in plaintext: the Supabase `service_role` key, the Supabase JWT
secret, and a **live** Razorpay key secret. Those files are the kind that get
committed. They now hold placeholders, but the values themselves should be
treated as burned.

| Key | Where to rotate | Why it matters |
|---|---|---|
| Supabase `service_role` | Project Settings → API → *Rotate* | Bypasses RLS entirely. Full read/write on every table. |
| Supabase JWT Secret | Project Settings → API → *Generate new secret* | Anyone holding it can mint a token for any user id. Rotating signs out all existing sessions — fine before launch. |
| Razorpay key secret | Account & Settings → API Keys → *Regenerate* | Signs order creation and `/verify`. A leaked live secret is a payment-fraud path. |
| Razorpay webhook secret | Set a fresh string in step 7 | You choose this one; just don't reuse the old value. |

The `anon` key does not need rotating — it is designed to be public, and RLS is
what protects the data behind it.

After rotating, the new values go **only** in:

- `valwithproof/.env` (gitignored, local dev)
- `frontend/.env.local` (gitignored, local dev)
- the Render dashboard (production)

**Verify:** `git log -p -- valwithproof/.env.example | findstr /c:"eyJhbGciOi"`
prints nothing. If it prints a key, that key is in your git history and rotating
is the only fix — deleting the file from the current commit does not remove it.

---

## 2. Git repository

The repo is already initialised at the folder root with one commit. Two things
still need doing, from Windows (a Linux sandbox can't clear git's lock files on
this mount):

```powershell
cd "C:\Users\sunny\Downloads\Report - valwithproof"

del /q .git\*.lock 2>nul
del /q .git\refs\heads\*.lock 2>nul

git branch -M main
git remote add origin https://github.com/<you>/valwithproof.git
git push -u origin main
```

The repo root is `Report - valwithproof`, not `valwithproof/`. That matters
later: Render's `rootDir` is `valwithproof`, Vercel's root is
`valwithproof/frontend`.

`.gitignore` excludes `.env*` (except the examples), `data/`, `venv/`,
`node_modules/`, the `archive*/` source CSVs and `newdata/`. The tracked tree is
97 files, ~1.4 MB.

**Verify before pushing:**

```powershell
git ls-files | findstr /i ".env"     # only the two .env.example files
git ls-files | findstr /i "data/"    # nothing
```

---

## 3. Supabase — database, auth, and index storage

1. Create a project at [supabase.com](https://supabase.com). Region: Mumbai
   `ap-south-1` if you're serving India.
2. **SQL Editor → New query** → paste `supabase/migrations/0001_init.sql` → Run.
   Then the same for `0002_plans.sql`.
3. **Authentication → Providers → Email**: enable. For first launch turn
   *Confirm email* **off** so you can test without a mail round-trip; turn it
   back on before real users arrive.
4. **Authentication → URL Configuration**: Site URL is your Vercel domain (you
   get it in step 6 — come back). Add `http://localhost:5173` to Redirect URLs.

### Collect four values — Project Settings → API

| Value | Used by | Secret? |
|---|---|---|
| Project URL — `https://<ref>.supabase.co` | both | no |
| `anon` / public key | both | no — RLS protects the data |
| `service_role` key | backend only | **yes — bypasses RLS** |
| JWT Secret | backend only | **yes** |

> The Project URL is the API URL, **not** the
> `supabase.com/dashboard/project/<ref>` link. `upload_index.py` rejects the
> dashboard form explicitly, because it's an easy and confusing mistake to make.

**Verify:** Table Editor shows `profiles`, `reports`, `subscriptions`,
`usage_counters`, `webhook_events`, each with a green *RLS enabled* badge.

---

## 4. Get the index into Supabase Storage

`data/` is ~243 MB and cannot go in git — GitHub rejects files over 100 MB, and
`vectors.npy` alone is 85 MB. It lives in a private Storage bucket, and Render
pulls it at build time.

```powershell
cd "C:\Users\sunny\Downloads\Report - valwithproof\valwithproof"
.\venv\Scripts\activate

# .env must already have SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY
python scripts/upload_index.py
```

The script creates the private `index` bucket, uploads five files, and writes a
`manifest.json` recording each file's size, SHA-256, and part count. Re-running
it skips anything whose checksum hasn't changed; `--force` re-uploads everything.

### Why it splits files

Supabase's Free plan caps a **single upload at 50 MB**. Three of the five files
are larger, so anything above 40 MB is split into numbered parts and reassembled
by `scripts/fetch_index.sh` on the server. Each reassembled file is checked
against its SHA-256; a truncated download fails the build rather than producing a
service that boots and then returns nonsense scores.

### Budget

Free gives 1 GB of storage and 5 GB of uncached egress a month. The index is
243 MB, so storage sits at about a quarter and each deploy costs ~243 MB of
egress — roughly **20 deploys a month**. Git LFS would have given you four.

`render.yaml`'s `buildCommand` already calls the fetch script. Nothing else to
wire up.

> **Don't** rebuild the index on Render (`run_pipeline.py`). It needs the raw
> source CSVs (~123 MB more), takes several minutes, and peaks well above the
> instance's memory during the TF-IDF fit.

**Verify:** Storage → `index` bucket shows `manifest.json` plus the parts, and
the bucket is marked **private**.

---

## 5. Render — the backend

1. **New → Blueprint**, point at your repo. Render reads `render.yaml`.
2. Confirm the plan says **Standard**. If it says Starter, change it — see §0.
3. Fill the `sync: false` variables in **Environment**:

```
CORS_ORIGINS               https://<your-app>.vercel.app
SUPABASE_URL               https://<ref>.supabase.co
SUPABASE_ANON_KEY          eyJ...
SUPABASE_SERVICE_ROLE_KEY  eyJ...        ← rotated secret
SUPABASE_JWT_SECRET        ...           ← rotated secret
RAZORPAY_KEY_ID            rzp_live_...
RAZORPAY_KEY_SECRET        ...           ← rotated secret
RAZORPAY_WEBHOOK_SECRET    <you choose>  ← reused in step 7
```

You won't have the Vercel URL yet — put a placeholder and come back after step 6.

> `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are needed at **build** time,
> not just runtime, because the index fetch runs in `buildCommand`. If either is
> missing the deploy stops at the fetch step with a clear message rather than at
> the first request.

**Verify:**

```bash
curl https://<your-api>.onrender.com/api/health
```

Expect `"status":"ready"`, `"records":278288`, `"auth_enabled":true`. The first
build is slow — dependency install, a 243 MB download, then ~5 s of index load.

If you see `not_ready`, the index didn't arrive. Check the build log for the
`ok data/cache/vectors.npy …` lines from `fetch_index.sh`.

---

## 6. Vercel — the frontend

1. **Add New → Project**, import the repo.
2. **Root Directory: `valwithproof/frontend`** — this matters; the repo root has
   no `package.json`.
3. Framework preset: Vite (auto-detected via `vercel.json`).
4. **Environment Variables** — all three, for Production *and* Preview:

```
VITE_API_URL             https://<your-api>.onrender.com
VITE_SUPABASE_URL        https://<ref>.supabase.co
VITE_SUPABASE_ANON_KEY   eyJ...
```

> Vite inlines `VITE_*` at **build** time. Changing one later requires a
> redeploy — editing it in the dashboard alone does nothing to the live site.

5. Deploy, then set Render's `CORS_ORIGINS` to the real Vercel URL, and
   Supabase → Auth → Site URL to the same.

**Verify:** open the site, sign up, run a validation. The topbar shows your plan
and remaining count. Scroll to the bottom — the team panel should show five
photos and one initials disc. A missing photo means
`frontend/public/assets/team/` didn't make it into the commit.

---

## 7. Razorpay — live payments

You're deploying with **live** keys, so this is real money from the first
transaction. Two things that only apply in live mode:

- **KYC must be complete.** Live keys don't activate until Razorpay has verified
  your business, which takes a few days. If `rzp_live_…` returns
  `authentication failed`, that is usually why.
- **Razorpay's test cards (`4111 1111 1111 1111`) do not work against live
  keys.** Test with the smallest real amount you can, using your own card, then
  refund it from the dashboard.

Setup:

1. **Account & Settings → API Keys → Regenerate** (per §1). Put the new key id
   and secret into Render.
2. **Account & Settings → Webhooks → Add New Webhook:**
   - URL: `https://<your-api>.onrender.com/api/billing/webhook`
   - Secret: the same string you set as `RAZORPAY_WEBHOOK_SECRET`
   - Active events: `payment.captured`, `payment.failed`, `order.paid`

**Verify:** pay ₹99 for Pro with your own card → plan flips to `pro` →
`subscriptions.status = 'active'` in Supabase → refund from the Razorpay
dashboard.

### How the money path is secured

The browser is never trusted to say it paid.

1. Client asks for an order. **The amount is read server-side from `PLANS`** —
   passing it from the client would let someone buy Business for ₹1.
2. Razorpay's modal handles the card. We never touch card data.
3. Two independent confirmations, both HMAC-verified:
   - `/verify` — client posts back the ids; signature over `order_id|payment_id`
     keyed with the API secret. Fast UI feedback.
   - `/webhook` — Razorpay's server-to-server call; signature over the **raw
     request body** keyed with the webhook secret. This is the authoritative
     grant, and it fires even if the user closes the tab mid-payment.
4. Every webhook event id is recorded; duplicates are dropped. Razorpay retries
   until it gets a 2xx, so without this one payment could grant a plan twice.
5. Signature comparison uses `hmac.compare_digest`, not `==` — constant-time.
6. RLS `WITH CHECK` on `profiles` stops a user updating their own row to
   `plan = 'business'`. Only the service role can change a plan.

> **The raw-body detail matters.** Parsing the webhook JSON and re-serialising it
> before hashing changes the bytes (key order, whitespace, unicode escapes) and
> the signature will never match. This is the most common cause of "signature
> verification failed".

---

## 8. Post-deploy checks

```bash
API=https://<your-api>.onrender.com

curl -s $API/api/health   | python -m json.tool   # ready, 278288, auth_enabled
curl -s $API/api/me       | python -m json.tool   # anonymous, limit 1
curl -s -X POST $API/api/validate \
     -H "Content-Type: application/json" \
     -d '{"idea":"AI tool that helps small restaurants cut food waste"}' \
   | python -c "import json,sys; d=json.load(sys.stdin); print(d['score']['total'], d['entitlement'])"
```

Run the third one twice — the second should return **402**, which is
`ANON_VALIDATIONS=1` working.

Then in the browser: sign up → validate → confirm the report saves → upgrade →
confirm personas and pricing sections appear.

---

## Plan limits, as built

| | Anonymous | Free | Pro | Max |
|---|---|---|---|---|
| Reports / month | **1** | **3** | **20** | **unlimited** |
| Saved report history | — | last 3 | all | all |
| Customer personas | — | — | ✅ | ✅ |
| Pricing recommendations | — | — | ✅ | ✅ |
| Price | — | ₹0 | **₹99** | **₹999** |

Counters are per calendar month (UTC) and reset on the 1st.

Change limits in `api/deps.py` (`PLAN_LIMITS`, `PLAN_FEATURES`) and prices in
`api/billing.py` (`PLANS`). Prices are in **paise** — `9_900` is ₹99.

The two files are cross-checked at import time: `billing.py` asserts each plan's
advertised `reports` equals what `PLAN_LIMITS` enforces, so the app refuses to
start rather than selling 20 reports and granting 5. If you change one, change
both.

---

## Things that will bite you

**Cold starts.** On Standard the service stays warm, but a deploy still costs
~5 s of index loading before the first request succeeds. `healthCheckPath` is set
so Render waits for readiness.

**One worker only.** Each Gunicorn worker loads its own copy of the index
(~526 MB). Two won't fit in 2 GB alongside request handling. Scale horizontally
(more instances), never by raising `--workers`.

**Report cache is per-process.** `/api/report/{id}.pdf` reads an in-memory
`OrderedDict`, so with multiple instances a PDF request can land on an instance
that never saw the report. Signed-in users are unaffected — their reports are in
Postgres. If you scale out, move PDF generation to read from `reports.payload`.

**Razorpay is INR-only** for domestic settlement. International cards work but
settle in INR.

**Free-tier Supabase pauses** after a week of inactivity. The first request after
that is slow while it wakes — and a Render build will fail outright if it tries
to fetch the index while the project is paused.

**Anonymous limits are per-process and in-memory.** They reset on redeploy and
aren't shared across instances. Deliberate: making them airtight would mean
fingerprinting or forcing signup.

**Re-uploading the index after a rebuild.** If you rerun `run_pipeline.py`,
`upload_index.py` notices the changed checksums and pushes only what moved — but
the next Render deploy is what actually picks it up. The running service keeps
serving the old index until then.

---

## Local development

```powershell
# Terminal 1 — API
cd "C:\Users\sunny\Downloads\Report - valwithproof\valwithproof"
.\venv\Scripts\activate
copy .env.example .env        # fill in with the rotated keys
uvicorn api.main:app --reload --port 8000

# Terminal 2 — frontend
cd "C:\Users\sunny\Downloads\Report - valwithproof\valwithproof\frontend"
copy .env.example .env.local  # fill it in
npm install
npm run dev
```

With no Supabase or Razorpay variables set, auth and billing switch themselves
off and the app runs anonymous and unlimited. That's the intended local default.

---

## Sources

- [Render instance types and pricing](https://render.com/docs/compute-plans)
- [Supabase Storage file size limits](https://supabase.com/docs/guides/storage/uploads/file-limits)
- [Supabase Storage bandwidth and egress](https://supabase.com/docs/guides/storage/serving/bandwidth)
- [Razorpay webhook validation](https://razorpay.com/docs/webhooks/validate-test/)
