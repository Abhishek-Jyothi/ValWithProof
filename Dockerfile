# ──────────────────────────────────────────────────────────────────────────
# ValWithProof — the meeting system.
#
# This image is the gateway and the shell: the sign-in door, the mentor
# portal, the admin console and the Founder ↔ Mentor meeting room. That is
# everything the meeting system is made of — the room's chat, files, notes and
# presence are served by this process, and its video is a Google Meet call in
# the mentor's own room, which never touches this container at all.
#
# What is deliberately NOT in here: the four feature engines under features/.
# Reports alone wants Python, pip and a 209 MB search index that is gitignored
# and cannot be built at deploy time; the two Vite dev servers are dev servers.
# They stay switched off through VWP_SERVICES, and the shell reports them as
# off rather than broken. Nothing about them is changed or removed — a full
# deployment is a different image, not a different codebase.
#
#   docker build -t valwithproof .
#   docker run -p 8080:8080 -v vwp-data:/data valwithproof
# ──────────────────────────────────────────────────────────────────────────

FROM node:22-alpine

# The gateway has zero dependencies, so there is nothing to install and no
# build step. `npm ci` on an empty dependency list is a no-op that only exists
# to fail a build if package.json ever grows one unnoticed.
WORKDIR /app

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
# No video setting. Each mentor's own Google Meet link lives on their profile
# in the registry under VWP_DATA_DIR, so it survives a redeploy with the rest
# of the mentor record and there is nothing here to keep in sync.
# Which engines this image is allowed to start. `experts` is in the image;
# reports, prototypes and apis are not, and the shell reports them as OFF
# rather than as broken — a feature that is legitimately not deployed must not
# look like one that has crashed.
#
# Overridable at run time. `VWP_SERVICES=none` gives the meeting system alone,
# which is a smaller thing to keep alive if that is all you need.
ENV VWP_SERVICES=experts,prototypes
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

CMD ["node", "gateway/server.js"]
