# Deploying ValWithProof to Vercel — frontend and backend

Measured 2026-08-03.

---

## Correction, recorded on purpose

An earlier version of this file said the backend could not run on Vercel,
because a serverless function's uncompressed bundle is capped at 250 MB and the
dependencies measured ~310 MB.

**That was wrong.** 250 MB is the general limit. **Python functions get 500 MB**,
and [Large Functions](https://vercel.com/docs/functions/limitations#large-functions-beta)
on Fluid Compute go to 5 GB. The original dependency set — scipy, pandas,
scikit-learn, numpy, reportlab and the rest, at ~310 MB — **would have fitted
all along.**

It is written down here rather than quietly deleted because the wrong number
drove a real decision, and anyone re-reading the commit history deserves to see
why the work below was done.

## So why keep the NumPy rewrite?

Because the reasons that survive the correction are still good ones — they are
just optimizations rather than the prerequisites they were presented as:

| | before | after |
|---|---:|---:|
| Deployed dependencies | ~310 MB | **~152 MB** |
| Lexical scoring, per query | ~80 ms (full pass over 9.07M non-zeros) | **1–3 ms** (touches ~30 columns) |
| Index download on cold start | 243 MB | **~190 MB** |
| Deserializing the model | `pickle.load` of fitted sklearn objects | plain `.npy` arrays |

The scoring number is the one that pays rent. Vercel bills active CPU time, so
a 25x cut on the dominant per-request computation is a direct cost reduction,
every request, forever. The bundle reduction just makes cold starts quicker.

And the ranking is unchanged — that is the whole point of
`scripts/parity_check.py`, and it is not optional. See below.

---

## 1. What changed in the code

| File | Change |
|---|---|
| `vwp/serving.py` | **New.** Pure-NumPy TF-IDF transform, SVD transform and CSC sparse matvec. Replaces everything sklearn and scipy did at request time. |
| `scripts/export_serving_index.py` | **New.** Converts the fitted sklearn index into that format. Runs locally, needs sklearn. |
| `scripts/parity_check.py` | **New.** Asserts the two implementations rank identically. |
| `scripts/fetch_index.py` | **New.** Pulls the index into `/tmp` at cold start. Python port of `fetch_index.sh`. |
| `api/index.py` | **New.** Vercel entrypoint: point at `/tmp`, fetch, then hand off to the unchanged `api/main.py`. |
| `vercel.json`, `pyproject.toml`, `.python-version` | **New.** Function config and a pinned entrypoint. |
| `vwp/index.py` | `load()` prefers the slim artifacts, falls back to the sklearn pickle. Build path unchanged, imports lazy. |
| `config.py` | `VWP_DATA_ROOT` / `VWP_REPORT_DIR` env overrides, and `mkdir` no longer raises on a read-only filesystem. |
| `requirements.txt` | scikit-learn and scipy moved out to `requirements-build.txt`. |

Nothing in `scoring.py`, `stats.py`, `report.py`, `pdf.py` or `api/main.py` was
touched. Pandas stays — it is woven through all of them, and at 66 MB against a
500 MB limit there is no reason to fight it.

---

## 2. Deploy it

### 2.1 Rotate the exposed keys first

`DEPLOYMENT.md` §1. The Supabase `service_role` key, the JWT secret and a live
Razorpay secret were in committed `.env.example` files. Do this before anything
is publicly reachable.

### 2.2 Export and verify the slim index

```bash
pip install -r requirements-build.txt      # sklearn + scipy, local only
python scripts/export_serving_index.py
python scripts/parity_check.py             # MUST pass before deploying
```

`parity_check.py` loads both implementations and compares them on the six probe
ideas from `config.py` — the same ones the `SIM_BANDS` thresholds were
calibrated against. It checks tokenization, query vectors, the top-50 ordering,
and the direct-match count at the `high` band, which is the number a user sees
as "direct competitors".

**A failure here is a deploy blocker.** The failure mode is not a crash. It is a
service that boots happily and returns subtly different similarity scores,
silently invalidating every threshold in `config.py`.

### 2.3 Upload the index

```bash
python scripts/upload_index.py --force
```

Pushes the nine slim artifacts to the private Supabase Storage bucket, splitting
anything over 40 MB (Supabase Free caps a single upload at 50 MB). Add
`--legacy` to also keep the sklearn artifacts there, so a fresh checkout can
re-export without rebuilding from the raw CSVs.

### 2.4 Backend project on Vercel

| Setting | Value |
|---|---|
| Root Directory | `valwithproof` |
| Framework preset | Other |
| Python version | 3.12 (from `.python-version`) |
| Entrypoint | `api.index:app` (from `pyproject.toml`) |

Environment variables — the same set `render.yaml` marks `sync: false`:

```
SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_JWT_SECRET
RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET
CORS_ORIGINS          https://<your-frontend>.vercel.app
CORS_ORIGIN_REGEX     https://.*\.vercel\.app
ANON_VALIDATIONS      1
```

`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are needed at **runtime** here,
not at build time as on Render — the fetch happens inside the function.

### 2.5 Frontend project on Vercel

A separate project against the same repository.

| Setting | Value |
|---|---|
| Root Directory | `valwithproof/frontend` |
| Framework preset | Vite (auto-detected) |

```
VITE_API_URL            https://<backend-project>.vercel.app
VITE_SUPABASE_URL       https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY  <anon-public-key>
```

Vite inlines these **at build time**. Changing one in the dashboard does nothing
until you redeploy. Verified: `npm ci && vite build` succeeds, 411 kB JS /
118 kB gzipped.

Then add the frontend URL to the backend's `CORS_ORIGINS` and redeploy it.

---

## 3. The honest cost: cold starts

This is the one thing Render gives you that Vercel does not.

The first request to a new instance downloads ~190 MB from Supabase Storage into
`/tmp` and loads it. Every later request to that instance pays nothing — `/tmp`
survives for the instance's lifetime and the pipeline is held in module state,
exactly as on Render.

Bounds, from the published limits:

- `/tmp` is 512 MB. The index is ~190 MB. Fits.
- Memory is 2 GB on Hobby, 4 GB on Pro. The loaded index is ~526 MB RSS, and
  `vectors.npy` and the lexical arrays are `mmap`ed, so the real figure is
  lower. Fits comfortably.
- Max duration is 300 s on Hobby. The fetch is nowhere near that.

What is genuinely unknown until you run it is how *often* a cold start happens.
Fluid Compute keeps instances alive far longer than classic Lambda, so it should
be occasional. If it turns out to be a real complaint, the fix is not to tune
`api/index.py` — it is to move retrieval into Supabase pgvector so there is no
index to fetch at all. That is a bigger change and it is not needed yet.

---

## 4. If you would rather not do any of this

`render.yaml` still works and is unchanged in intent. Render is a long-lived
process with no cold-start problem, and it costs $25/mo. The NumPy serving path
benefits it too — it loads faster and scores 25x quicker — so none of the above
is wasted if you deploy there instead.

Update its `buildCommand` to fetch the slim index rather than the legacy one:

```yaml
buildCommand: |
  pip install --upgrade pip
  pip install -r requirements.txt
  python scripts/fetch_index.py --dest .
```
