/* Hash router. Routes are plain strings with :params.

     #/match  #/mentor/:id  #/meetings  #/messages/:mentorId?  #/pitch */

const routes = [];
let onChange = () => {};

/* ── leaving a view ───────────────────────────────────────────────────────
   Every view paints into the same #view element, and that element is never
   removed from the document — mount() only replaces its children. So a view
   that starts a timer cannot work out that it has been left by asking
   whether its own root is still connected: the answer is yes, forever, for
   every view that ever ran.

   That is not a hypothetical. "Browse mentors" polled every eight seconds
   and stopped itself on exactly that check, so once it had been opened once
   it kept repainting the whole view — over Find a mentor, over My meetings,
   over Messages — every eight seconds until the tab was closed. Opening any
   other tab looked like it worked and then turned into Browse a moment
   later.

   So departure is announced rather than inferred. A view registers whatever
   it started; the router runs those the instant another route wins.

   `generation` is the same idea for work that is already in flight. An async
   view that awaits a fetch can come back to find the user three routes away,
   and painting then is the same bug arriving by a slower road. It takes a
   token on entry and checks it before it touches the DOM. */
const teardowns = new Set();
let generation = 0;

/** Register a cleanup to run when this view is replaced. */
export function onLeave(fn) { teardowns.add(fn); }

/** A stamp for the render in progress; compare with `isStale` after an await. */
export const viewToken = () => generation;
export const isStale = token => token !== generation;

function leave() {
  generation += 1;
  for (const fn of teardowns) {
    /* One cleanup throwing must not strand the others, or block the next
       view from painting. */
    try { fn(); } catch (err) { console.error('view cleanup failed', err); }
  }
  teardowns.clear();
}

export function defineRoutes(table, handler) {
  routes.length = 0;
  for (const [pattern, name] of Object.entries(table)) {
    const keys = [];
    /* Optional params swallow their own leading slash, so `/messages/:id?`
       matches both `/messages` and `/messages/abc`. */
    const rx = new RegExp('^' + pattern
      .replace(/\/:(\w+)\?/g, (_, k) => { keys.push(k); return '(?:/([^/]+))?'; })
      .replace(/\/:(\w+)/g, (_, k) => { keys.push(k); return '/([^/]+)'; }) + '$');
    routes.push({ rx, keys, name });
  }
  onChange = handler;
  window.addEventListener('hashchange', resolve);
}

export function resolve() {
  /* Before anything paints. Whatever the last view left running stops here,
     so no two views are ever writing to #view at the same time. */
  leave();
  const path = (location.hash.replace(/^#/, '') || '/match').replace(/\/+$/, '') || '/match';
  for (const r of routes) {
    const m = path.match(r.rx);
    if (!m) continue;
    const params = {};
    r.keys.forEach((k, i) => { if (m[i + 1] !== undefined) params[k] = decodeURIComponent(m[i + 1]); });
    return onChange(r.name, params, path);
  }
  return onChange('match', {}, '/match');
}

/* `silent` updates the URL without re-rendering — used when a view already
   painted the new state itself. */
export function navigate(path, { silent = false } = {}) {
  const next = `#${path}`;
  if (location.hash === next) return silent ? undefined : resolve();
  if (silent) {
    history.replaceState(null, '', next);
  } else {
    location.hash = next;
  }
}

export const currentPath = () => location.hash.replace(/^#/, '') || '/match';
