# Deploying on Vercel

Read this before you plan the deploy, because the short answer is not the one
you want.

## The short answer

**This product cannot run on Vercel alone, and no amount of restructuring will
change that.** Not because it is badly built — because three things it does are
things Vercel's model does not offer:

| What the product does | Why Vercel cannot |
|---|---|
| `gateway/supervisor.js` starts and watches **six child processes** | Serverless functions have no long-running process to start them from, and nothing to keep them alive between requests. |
| Reports loads a **209 MB search index** and holds it in memory across requests | Vercel functions cap well under that, and each cold start would reload it. The whole design of `api/main.py` is "load once, reuse" — the opposite of per-invocation. |
| The gateway **writes JSON to disk** and expects it to still be there | Vercel's filesystem is read-only except `/tmp`, and `/tmp` does not survive the invocation. Every balance would vanish. |

A deploy that pretends otherwise fails in the worst way available: it works in
testing, and loses somebody's credits in production.

## What actually works

Split it. Vercel is excellent at the parts that suit it and should be given
only those.

```
Vercel                          the shell, static
  shell/                        index.html, credits.js, shell.css, portals
                                (no build step — it is already static)

A host with a process           the gateway + money API
  Render / Fly / Railway        gateway/server.js, gateway/money/*
  a container, one process      sessions, wallets, ledger, expert bookings

A host with memory              Reports
  Render / Fly, 2 GB+           the Python engine and its index
  a persistent disk             features/reports/data/cache

Same or another container       Prototypes, APIs, Experts
                                small Node processes, no special needs

Postgres / Supabase             money, once there is more than one process
```

The gateway is already built for this: `VWP_SERVICES` decides which features a
given instance starts, so one image can run everything on a laptop and a
different subset per host in production.

## If you must have the money API on Vercel

It is the one part that could go serverless, and there is exactly one thing to
get right. **Read `gateway/money/drivers/README.md` first.**

The credit system's safety rests on `store.mutate()` being a real critical
section — nothing else touching a collection between the balance read and the
balance write. Today that guarantee comes from a promise chain in one Node
process. It is genuinely airtight there, and **completely worthless the moment
there are two processes**, which is what serverless is by definition.

Two concurrent invocations both reading a balance of 10 and both spending it
would each see a valid balance, and the founder would get two reports for one
report's credits. That is not a hypothetical: it is the normal behaviour of the
JSON driver under concurrency, and it is why the driver seam exists.

So: **swap the driver before you swap the runtime.** A Postgres driver whose
`mutate` is a transaction with `SELECT … FOR UPDATE` restores the guarantee.
The sketch is in the drivers README; nothing above `store.js` changes, because
nothing above `store.js` knows what storage is.

```
VWP_STORE=postgres
DATABASE_URL=postgres://…
```

`gateway/money/store.js` refuses to boot on an unknown `VWP_STORE` rather than
guessing, which is the behaviour you want from the module that holds the money.

## Sessions

`gateway/auth.js` keeps sessions in a `Map` and mirrors them to
`data/sessions.json`. Same problem, same shape of fix: on more than one
process, sessions belong in the shared store. It is a smaller job than the
wallet — a session is a read and a write with no invariant to protect — but do
not deploy plural without doing it, or signing in will work about half the
time.

## What the shell needs

Nothing. It is static files with no build step. Point Vercel at `shell/` and
set one rewrite so API calls reach wherever the gateway actually lives:

```json
{
  "rewrites": [
    { "source": "/api/:path*", "destination": "https://your-gateway.example.com/api/:path*" },
    { "source": "/f/:path*",   "destination": "https://your-gateway.example.com/f/:path*" }
  ]
}
```

Two things that will bite if the shell and the gateway end up on different
hostnames:

**The session cookie is `SameSite=Lax`.** Cross-site XHR will not send it, and
every signed-in request will look signed-out. Either keep them on one apex
domain (`app.example.com` and `api.example.com` are fine with a `Domain=`
attribute), or move to `SameSite=None; Secure` — and then read up on CSRF,
because `Lax` was doing that work for you.

**`credits.js` patches `fetch` inside the framed feature**, which the browser
only permits because the frame is same-origin. Serve a feature from a different
hostname and the paywall stops being able to explain itself: the 402 still
blocks the request correctly, but the founder sees the feature's raw error
instead of the sheet offering to fix it. Keep the features behind the gateway's
own origin through the existing `/f/…` proxy.

## The honest recommendation

Put the shell on Vercel because it is free and fast and static. Put everything
else in one container on a host that gives you a process and a disk — Render's
free tier runs this whole product today, and Fly is the same shape.

Move to Postgres when you have real users, not before: the JSON store is
correct for one process, and one process is correct until it is not.
