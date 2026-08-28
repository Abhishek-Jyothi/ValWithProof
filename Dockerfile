# ──────────────────────────────────────────────────────────────────────────
# ValWithProof — the meeting system.
#
# This image is the gateway and the shell: the sign-in door, the mentor
# portal, the admin console and the Founder ↔ Mentor meeting room. That is
# everything the meeting system is made of — the room's chat, files, notes and
# presence are served by this process, and its video is a Google Meet call in
# the mentor's own room, which never touches this container at all.
#
# Three of the four feature engines ship here: Experts, Prototypes and APIs.
# APIs is compiled in a builder stage below rather than run as the dev servers
# it uses on a laptop.
#
# What is still NOT in here is Reports: it wants Python, pip and a ~190 MB
# search index that is gitignored and fetched from object storage at build
# time, and it holds that index in memory. It is its own service on its own
# plan — see features/reports/render.yaml — and the gateway reaches it over
# the network. Switched off here through VWP_SERVICES, and the shell reports
# it as off rather than broken.
#
#   docker build -t valwithproof .
#   docker run -p 8080:8080 -v vwp-data:/data valwithproof
# ──────────────────────────────────────────────────────────────────────────

# ──────────────────────────────────────────────────────────────────────────
# Stage 1 — the APIs engine, compiled.
#
# This feature was excluded from the image because "the APIs UI is a Vite dev
# server", which was true of how it RAN and never of what it is: three npm
# workspaces with a real `build` script each. A dev server is not a thing to
# deploy; its build output is, and the output is 20 MB of runtime dependencies,
# a compiled Express server and a hashed 200 kB bundle.
#
# Both --base and VITE_API_BASE_URL are decided here rather than at run time.
# Vite inlines them at build, so this is the only moment they can be set: the
# bundle asks for /f/apis/assets/… and calls /f/apis-api, which are the paths
# the gateway serves it at. Change the proxy prefixes in gateway/config.js and
# these two have to change with them.
# ──────────────────────────────────────────────────────────────────────────
FROM node:22-alpine AS apis-build
WORKDIR /build

# Manifests first, so a change to the source does not reinstall the world.
COPY features/apis/package.json features/apis/package-lock.json ./
COPY features/apis/packages/shared/package.json ./packages/shared/
COPY features/apis/server/package.json ./server/
COPY features/apis/web/package.json ./web/
RUN npm ci --no-audit --no-fund

COPY features/apis/ ./
RUN npm run build:shared \
 && npm run build -w @vwp/server \
 && VITE_API_BASE_URL=/f/apis-api npm run build -w @vwp/web -- --base=/f/apis/ \
 && npm prune --omit=dev

# ──────────────────────────────────────────────────────────────────────────
# Stage 2 — the Reports UI, compiled.
#
# Reports is two things and only one of them is heavy. The engine is Python
# holding a ~190 MB index in memory and runs as its own service; this is the
# other half — a Vite React app with two dependencies that builds to 170 kB of
# static files. There is no reason for that to be absent from a deployment,
# and it was only ever absent because it shared a name with the engine.
#
# VITE_API_URL is baked in at build, like the APIs bundle: the UI calls
# /f/reports-api, the gateway proxies that to VWP_REPORTS_ORIGIN, and the
# browser never learns that the engine is on another host.
# ──────────────────────────────────────────────────────────────────────────
FROM node:22-alpine AS reports-build
WORKDIR /build
COPY features/reports/frontend/package.json features/reports/frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY features/reports/frontend/ ./
RUN VITE_API_URL=/f/reports-api npm run build -- --base=/f/reports/

# ──────────────────────────────────────────────────────────────────────────
# Stage 3 — the product.
# ──────────────────────────────────────────────────────────────────────────
FROM node:22-alpine

# The gateway has zero dependencies, so there is nothing to install and no
# build step. `npm ci` on an empty dependency list is a no-op that only exists
# to fail a build if package.json ever grows one unnoticed.
WORKDIR /app

# The one thing in this image that is not JavaScript.
#
# The Experts engine ranks mentors by spawning features/experts/pipeline/run.py
# per call — analyse the brief, score the mentors, apply the taxonomy. Without
# an interpreter that spawn fails with `spawn python3 ENOENT`, and the failure
# surfaces where it hurts most: a founder presses "Build my shortlist" and gets
# an error, on a page that is otherwise running perfectly.
#
# The interpreter and nothing else. All 745 lines of that pipeline import only
# json, os, re and sys — there is no requirements.txt in features/experts and
# nothing here to pip install, which is why this is one apk line rather than a
# second builder stage.
RUN apk add --no-cache python3

COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund

# Only what the meeting system serves. features/ is excluded here and in
# .dockerignore, which is what keeps this image small.
COPY gateway/ ./gateway/
COPY shell/ ./shell/
COPY scripts/ ./scripts/

# The Experts engine — the half of the marketplace a founder uses to FIND a
# mentor, as opposed to the half that runs the meeting once one is booked.
# Zero dependencies, node:http, a JSON store: it costs a few hundred kilobytes
# and starts instantly, which is why it is the one of the four that ships.
# See .dockerignore for why the other three do not.
COPY features/experts/ ./features/experts/

# The prototype generator. Zero dependencies and a node:http server, like
# Experts — 5 MB once ml/ and examples/ are left behind (.dockerignore), and
# it answers on 4010 the moment the supervisor starts it. Reports and APIs
# still do not ship: Reports wants Python and a 209 MB index, and the APIs UI
# is a Vite dev server.
COPY features/prototypes/ ./features/prototypes/

# The APIs engine, as stage 1 left it: the compiled server, the compiled UI,
# the shared wire types both import, and the pruned runtime dependencies. No
# TypeScript, no Vite, no sources. The package.json files come with it because
# they carry `"type": "module"` — without them node reads dist/*.js as CommonJS
# and the server dies on its first `import`.
COPY --from=apis-build /build/package.json ./features/apis/package.json
COPY --from=apis-build /build/node_modules ./features/apis/node_modules
COPY --from=apis-build /build/packages/shared/package.json ./features/apis/packages/shared/package.json
COPY --from=apis-build /build/packages/shared/dist ./features/apis/packages/shared/dist
COPY --from=apis-build /build/server/package.json ./features/apis/server/package.json
COPY --from=apis-build /build/server/dist ./features/apis/server/dist
COPY --from=apis-build /build/web/dist ./features/apis/web/dist

# The Reports UI. Static files and nothing else — no Python, no index, no
# process. It reports itself as off until VWP_REPORTS_ORIGIN names an engine.
COPY --from=reports-build /build/dist ./features/reports/frontend/dist

# Compile the portals' JSX ahead of time. In development each portal loads a
# 2.8 MB compiler and compiles itself in the browser, which is a good way to
# author a self-contained document and a bad way to serve one: the first thing
# a mentor on a phone sees is a blank screen while it downloads and runs.
#
# `--check` makes this a build step rather than a hope — it fails the image if
# any portal came out with an uncompiled block, without a mount point, or still
# shipping the compiler. dist/ is gitignored, so it is built here rather than
# copied in, and the source under shell/ is untouched and still reloadable.
RUN npm run build

# 0.0.0.0 said out loud: a container that binds loopback accepts nothing from
# outside itself, and the platform's health check reads that as a dead deploy.
ENV HOST=0.0.0.0
ENV GATEWAY_PORT=8080
# The mentor registry, the meetings, the credentials and the sessions. Mount a
# volume here or a redeploy takes your verified mentors with it.
ENV VWP_DATA_DIR=/data
# /data does not survive a restart unless a volume is mounted over it, so
# this image keeps credentials.json and sessions.json in Supabase instead —
# pulled down before the gateway starts, pushed back on every write. Turned
# on here rather than inferred from the keys, so that a laptop with the same
# keys in .env never writes to the deployed project. See
# gateway/state-sync.js; VWP_STATE_SYNC=off opts back out.
ENV VWP_STATE_SYNC=on
# No video setting. Each mentor's own Google Meet link lives on their profile
# in the registry under VWP_DATA_DIR, so it survives a redeploy with the rest
# of the mentor record and there is nothing here to keep in sync.
# Which engines this image is allowed to start. Experts, Prototypes and the
# APIs server are in the image; `apis-web` is not a process here at all (it is
# compiled, and the gateway serves the files), and Reports is a separate
# service. Anything not named reports itself as OFF rather than as broken — a
# feature that is legitimately not deployed must not look like one that has
# crashed.
#
# Overridable at run time. `VWP_SERVICES=none` gives the meeting system alone,
# which is a smaller thing to keep alive if that is all you need.
ENV VWP_SERVICES=experts,prototypes,apis-server
# Production, said out loud. Two things read it: the gateway refuses to boot on
# the administrator passwords that ship in the source (see the refusal in
# server.js — a container is never somebody's laptop), and npm skips dev
# dependencies. Neither is a nicety: a public admin console is the one failure
# in this product that cannot be undone after the fact.
ENV NODE_ENV=production

RUN mkdir -p /data && chown -R node:node /data /app
VOLUME ["/data"]
USER node

EXPOSE 8080

# The cheap one. /api/health is the rich answer for a human and goes "partial"
# whenever a feature is legitimately not deployed, which is always true here.
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.GATEWAY_PORT||8080)+'/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

# Two steps, one process. The hydrate script pulls credentials.json and
# sessions.json down from Supabase into /data and exits; auth.js then reads
# a populated directory at import time exactly as it does on a laptop. It is
# `&&` rather than `;` on purpose — a gateway that boots on an empty /data
# looks like every account has been deleted. See gateway/state-sync.js.
#
# `exec` so the gateway becomes PID 1 and receives SIGTERM directly: the
# shutdown handler flushes the last unsent state push, and a shell sitting
# in between would swallow the signal and lose it.
CMD ["sh", "-c", "node scripts/hydrate-state.js && exec node gateway/server.js"]
