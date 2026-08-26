# Deploying the meeting system

The Founder ↔ Mentor meeting room needs one process and one certificate. This
is the shortest path from the folder on your laptop to two people in a real
call, and the reasons for each step, because the two things that go wrong here
go wrong silently.

## Why HTTPS still matters

It is no longer about the camera. This product used to capture video itself and
embed a Jitsi frame, and a browser refuses `getUserMedia` on a plain `http://`
address with a hostname or an IP — so HTTPS was the difference between a
working call and a dead one. Video is Google Meet now, on Google's own secure
origin, and no camera is ever requested from your domain.

What HTTPS still buys you: the session cookie is only marked `Secure` behind
it, decks and reports uploaded into a room travel in the clear without it, and
browsers put a warning next to a sign-in page served over `http://` — which is
the page your mentors see first.

`navigator.clipboard` is the same story — **Copy founder link** falls back to a
`window.prompt` you can copy out of, so that one degrades rather than breaks.

## What this ships

The image is the gateway and the shell: sign-in, the mentor portal, the admin
console and the meeting room. That is the whole meeting system — the room's
chat, files, notes and presence are served by this one process, and its video
is a Google Meet call in the mentor's own room, which never touches your
server.

The four feature engines under `features/` are **not** in the image, switched
off with `VWP_SERVICES=none`. Reports alone wants Python, pip and a 209 MB
search index that is gitignored and cannot be rebuilt at deploy time. Nothing
about those four is changed or removed; a full deployment is a different image,
not a different codebase. Remove the `VWP_SERVICES` line and the `features/`
entry in `.dockerignore` when you want them.

## Environment

| Variable | Set it to | Why |
|---|---|---|
| `HOST` | `0.0.0.0` | A container that binds loopback accepts nothing from outside itself. The image sets this. |
| `GATEWAY_PORT` | leave unset on a PaaS | Render, Railway, Fly and Heroku assign a port and pass it as `PORT`; the gateway falls back to it. `GATEWAY_PORT` still wins wherever it is set. |
| `VWP_DATA_DIR` | a mounted volume, e.g. `/data` | Mentors, meetings, the admin credential and sessions live here as JSON. Without a volume, a redeploy takes all four with it. |
| `VWP_ADMIN_PASSWORD` | your own | Unset, the gateway generates one and prints it to the log exactly once. |
| `PUBLIC_URL` | your `https://` address | Only cosmetic — the founder link is built from the browser's own origin. Also forces the session cookie to `Secure`. |
| `VWP_SERVICES` | `none` | The four engines are not in this image. |

## Docker

```
docker build -t valwithproof .
docker volume create vwp-data
docker run -d --name vwp -p 8080:8080 \
  -v vwp-data:/data \
  -e VWP_ADMIN_PASSWORD='choose-something-long' \
  valwithproof
```

Then put TLS in front of it:

```
export VWP_SITE_ADDRESS=meet.yourdomain.com
export VWP_UPSTREAM=127.0.0.1:8080
caddy run --config Caddyfile
```

Caddy gets the certificate from Let's Encrypt itself and sets
`X-Forwarded-Proto`, which is what `gateway/auth.js` reads to decide whether
the session cookie is marked `Secure`. Point the domain's A record at the box
before starting it, or the certificate cannot be issued.

## A platform instead (Render, Railway, Fly)

Push the repository, point the service at the `Dockerfile`, and set:

```
VWP_ADMIN_PASSWORD=...      your own
VWP_DATA_DIR=/data          with a persistent disk mounted at /data
VWP_SERVICES=none
```

Leave `PORT` alone — the platform sets it and the gateway follows it. Leave
`GATEWAY_PORT` unset. Point the health check at **`/healthz`**, not
`/api/health`: the second one is the rich answer for a human and reports
`partial` whenever a feature is legitimately not deployed, which is always true
here. HTTPS is automatic on all three.

## Testing it with two people

1. Open `https://your-domain/mentor`, register, then verify that account from
   `https://your-domain/admin`.
2. **As the mentor, go to Session setup and paste your Google Meet link.** Open
   [meet.google.com/new](https://meet.google.com/new), copy the link out of the
   address bar, paste it in, save. Skip this and step 5 has nothing to click —
   the product will tell you so in three places, but it is still the step
   people miss.
3. As the mentor, open the confirmed booking and press **Open workspace**, then
   **Copy founder link**.
4. Send that link to the founder. They need no account — the link is the
   capability.
5. Both of you press **Join Google Meet**. It opens in a second tab; leave the
   workspace tab open beside it.

Two tabs, on purpose: `meet.google.com` refuses to be put in a frame, so the
call cannot live inside the workspace. One browser is fine for this test — the
workspace never touches the camera, so the two tabs are not competing for it.

## The one thing to know about the link

The Meet room belongs to the mentor, not to this product. That is the point:
the mentor is the host, they are already signed in, and they can admit a
founder who arrives before them. Nobody is left knocking at a room whose owner
does not exist.

The cost is that a mentor with no link on their profile has founders with
nothing to click. The product refuses to paper over it — the mentor's setup tab
says it, the founder's booking card says it, and the meeting room says it, with
the paste-it-here field right there for the mentor. Check a new mentor has done
this before you put a founder in front of them.

A mentor's Meet link is reusable, so one link covers every session they ever
take. If they would rather use a fresh room per session, they can paste a new
link from inside the meeting room — it saves to their profile from there too.
