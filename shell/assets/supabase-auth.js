/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — Supabase sign-in, in the browser.

   Four ways in — an email and password, Google, LinkedIn, and a phone
   number — and then one thing at the end of all four: hand the access token
   to this product's own gateway and get a session cookie back.

   ── why this is not supabase-js ──────────────────────────────────────────

   Because the whole of what this product needs from it is four HTTP calls,
   and the alternatives were both worse:

     from a CDN   a sign-in screen that stops working when somebody else's
                  network does, in a product whose portals deliberately vendor
                  React for exactly that reason. The head of every portal in
                  shell/portals says so in as many words.
     vendored     a hundred and fifty kilobytes of library, most of it a
                  Postgres client and a realtime socket, carried on every page
                  load so that four `fetch` calls can be spelled differently.

   The endpoints below are Supabase Auth's own REST API — `/token`, `/otp`,
   `/verify`, `/authorize` — which is what supabase-js calls too. What is
   given up is the session management: this file does not refresh tokens, does
   not persist them, and does not keep a user object. It does not need to.
   The token is used once, within seconds, and traded for a cookie the gateway
   issues. After that Supabase is not in the loop at all.

   ── the shape of every function here ─────────────────────────────────────

   `{ ok: true, ... }` or `{ ok: false, error: '<a sentence>' }`. Never throws.
   A sign-in screen has exactly one useful thing to do with a failure, which
   is show it to the person standing there, and a rejected promise on this
   path becomes an unhandled error and a form that silently does nothing.
   ───────────────────────────────────────────────────────────────────────── */

(function (global) {
  'use strict';

  var cfg = null;
  var cfgPromise = null;

  /** What the gateway says about this install. Fetched once per page. */
  function config() {
    if (cfg) return Promise.resolve(cfg);
    if (cfgPromise) return cfgPromise;
    cfgPromise = fetch('/api/auth/supabase/config', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : { enabled: false }; })
      .catch(function () {
        /* The gateway is the thing serving this page, so failing to reach it
           means something is badly wrong — but a sign-in screen that throws
           is worse than one that quietly offers only the password form. */
        return { enabled: false, providers: {} };
      })
      .then(function (c) { cfg = c; return c; });
    return cfgPromise;
  }

  function auth(path) {
    return cfg.url.replace(/\/+$/, '') + '/auth/v1' + path;
  }

  /** Every call to Supabase carries the publishable key. It is designed to be
   *  public — it ships in every Supabase client on the web.
   *
   *  The `authorization` copy of it is sent only when that key is a JWT, and
   *  that condition is the whole reason this is a function.
   *
   *  Supabase is retiring the legacy `anon` JWT in favour of a key that is not
   *  one — `sb_publishable_…` — and is explicit that the new key belongs in
   *  `apikey` and nowhere else: sent as a Bearer token it is parsed as a JWT,
   *  fails to be one, and the request comes back `Invalid JWT`. A project
   *  created today hands out the new key by default, so without this every
   *  button on this page would break in a way that reads, to the person
   *  standing there, like a wrong password.
   *
   *  `apikey` alone is what these endpoints require; the Bearer copy was only
   *  ever what supabase-js happens to also send. Keeping it for a JWT key
   *  costs nothing and leaves an older project on exactly the path it was on.
   */
  function headers() {
    var h = {
      'content-type': 'application/json',
      apikey: cfg.anonKey,
    };
    if (String(cfg.anonKey || '').split('.').length === 3) {
      h.authorization = 'Bearer ' + cfg.anonKey;
    }
    return h;
  }

  /**
   * Talk to Supabase Auth and normalise the answer.
   *
   * Supabase reports errors in three different shapes depending on how old
   * the endpoint is: `error_description`, `msg`, and `message`. Reading all
   * three here means no caller has to know that, and a person never sees the
   * word "undefined" on a sign-in screen.
   */
  function call(path, body) {
    return fetch(auth(path), {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify(body),
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (r.ok && d.access_token) return { ok: true, token: d.access_token, data: d };
        if (r.ok) return { ok: true, data: d, token: '' };
        return {
          ok: false,
          status: r.status,
          error: d.error_description || d.msg || d.message || d.error
            || ('Supabase answered ' + r.status),
        };
      });
    }).catch(function (e) {
      return { ok: false, status: 0, error: 'Could not reach Supabase — ' + e.message };
    });
  }

  /* ── the last step, shared by all three ways in ─────────────────────────
     Trade the access token for a session of this product's own. Everything
     above this line is Supabase's; everything below it is the gateway's. */
  function exchange(token, role) {
    return fetch('/api/auth/supabase', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ accessToken: token, role: role }),
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (r.ok) return { ok: true, status: r.status, data: d };
        return { ok: false, status: r.status, error: d.detail || d.error || ('Sign-in failed (' + r.status + ')') };
      });
    }).catch(function (e) {
      return { ok: false, status: 0, error: e.message };
    });
  }

  /* ═══════════════════════════════════════════════ email and password ══ */

  function signInWithPassword(email, password, role) {
    return config().then(function (c) {
      if (!c.enabled) return { ok: false, error: 'Supabase sign-in is not set up on this install.' };
      return call('/token?grant_type=password', { email: email, password: password })
        .then(function (out) {
          if (!out.ok) return out;
          return exchange(out.token, role);
        });
    });
  }

  function signUpWithPassword(email, password, role) {
    return config().then(function (c) {
      if (!c.enabled) return { ok: false, error: 'Supabase sign-in is not set up on this install.' };
      return call('/signup', { email: email, password: password }).then(function (out) {
        if (!out.ok) return out;
        /* A project with email confirmation ON — which is the default, and
           the right setting — answers a signup with a user and NO access
           token. That is not a failure and must not be reported as one: the
           person has to open their inbox before there is anything to trade. */
        if (!out.token) {
          return {
            ok: true,
            pending: true,
            message: 'Check your email and open the confirmation link, then sign in.',
          };
        }
        return exchange(out.token, role);
      });
    });
  }

  /* ═══════════════════════════════════════════════════ a phone number ══ */

  function sendPhoneCode(phone) {
    return config().then(function (c) {
      if (!c.enabled || !c.providers.phone) {
        return { ok: false, error: 'Phone sign-in is not switched on for this install.' };
      }
      return call('/otp', { phone: phone, create_user: true }).then(function (out) {
        if (!out.ok) return out;
        return { ok: true, message: 'We sent a code to ' + phone + '.' };
      });
    });
  }

  function verifyPhoneCode(phone, code, role) {
    return config().then(function (c) {
      if (!c.enabled) return { ok: false, error: 'Supabase sign-in is not set up on this install.' };
      return call('/verify', { phone: phone, token: code, type: 'sms' }).then(function (out) {
        if (!out.ok) return out;
        if (!out.token) return { ok: false, error: 'That code did not work. Ask for a new one.' };
        return exchange(out.token, role);
      });
    });
  }

  /* ══════════════════════════════════════════ Google and LinkedIn ══
     A redirect, not a popup.

     A popup is nicer when it works and is blocked by default in enough
     browsers — and on enough phones — that the failure mode is a button that
     does nothing at all. A full-page redirect always works.

     `redirect_to` comes back to THIS page with the token in the URL fragment.
     A fragment rather than a query string is Supabase's choice and a good
     one: a fragment is never sent to a server, so the access token does not
     land in this product's access log on the way past.

     `role` is carried through sessionStorage rather than in the redirect URL,
     because Supabase requires every redirect target to be on an allow-list
     and a per-role URL means three entries to keep in step. And because the
     role is stored rather than encoded, the SECOND provider cost nothing:
     `completeRedirect` below is the same code whichever button was pressed —
     what comes back is an access token either way, and by then it no longer
     matters where it came from.

     ── on the LinkedIn slug ────────────────────────────────────────────────
     `linkedin_oidc`, not `linkedin`. The bare name was Supabase's original
     provider against LinkedIn's old v2 API; LinkedIn retired that in favour
     of Sign In with LinkedIn using OpenID Connect, and Supabase added the
     replacement under a new name rather than changing what the old one meant.
     `provider=linkedin` on a project configured today comes back
     "Unsupported provider", which is why the slug is kept here next to the
     flag name rather than derived from it. */

  var ROLE_KEY = 'vwp.supabase.role';

  /* flag on /api/auth/supabase/config → the slug Supabase Auth answers to. */
  var OAUTH = {
    google: { slug: 'google', label: 'Google' },
    linkedin: { slug: 'linkedin_oidc', label: 'LinkedIn' },
  };

  /**
   * Leave for a provider's consent screen.
   *
   * `name` is the key on `config().providers`, not the Supabase slug — a
   * caller asks for 'linkedin' and this knows the rest.
   */
  function signInWithOAuth(name, role) {
    return config().then(function (c) {
      var p = OAUTH[name];
      if (!p) return { ok: false, error: 'Unknown sign-in provider: ' + name };
      if (!c.enabled || !c.providers[name]) {
        return { ok: false, error: p.label + ' sign-in is not switched on for this install.' };
      }
      try { sessionStorage.setItem(ROLE_KEY, role); } catch (e) { /* read back defensively below */ }
      var back = location.origin + location.pathname;
      location.href = auth('/authorize?provider=' + p.slug + '&redirect_to=' + encodeURIComponent(back));
      /* Never resolves in practice — the page is leaving. Returned so a
         caller that awaits this does not sit on a pending promise if the
         navigation is blocked. */
      return { ok: true, redirecting: true };
    });
  }

  function signInWithGoogle(role) { return signInWithOAuth('google', role); }
  function signInWithLinkedIn(role) { return signInWithOAuth('linkedin', role); }

  /**
   * Finish an OAuth sign-in, if this page load is the far side of one.
   *
   * Returns null when the URL carries no token, so a page can call this on
   * every load without branching first.
   *
   * The fragment is cleared with `replaceState` whatever the outcome. An
   * access token sitting in the address bar is one screenshot, one shared
   * link or one back-button away from somewhere it should not be, and it
   * stays valid for an hour.
   */
  function completeRedirect(fallbackRole) {
    var hash = location.hash || '';
    if (hash.indexOf('access_token=') < 0 && hash.indexOf('error=') < 0) return Promise.resolve(null);

    var params = new URLSearchParams(hash.replace(/^#/, ''));
    var token = params.get('access_token');
    var err = params.get('error_description') || params.get('error');

    try {
      history.replaceState(null, '', location.pathname + location.search);
    } catch (e) { /* a stale fragment is untidy, not dangerous */ }

    if (err) return Promise.resolve({ ok: false, error: err });
    if (!token) return Promise.resolve(null);

    var role = fallbackRole;
    try { role = sessionStorage.getItem(ROLE_KEY) || fallbackRole; } catch (e) { /* use the fallback */ }
    try { sessionStorage.removeItem(ROLE_KEY); } catch (e) { /* harmless */ }

    return exchange(token, role);
  }

  global.VWPSupabase = {
    config: config,
    signInWithPassword: signInWithPassword,
    signUpWithPassword: signUpWithPassword,
    sendPhoneCode: sendPhoneCode,
    verifyPhoneCode: verifyPhoneCode,
    signInWithOAuth: signInWithOAuth,
    signInWithGoogle: signInWithGoogle,
    signInWithLinkedIn: signInWithLinkedIn,
    completeRedirect: completeRedirect,
  };
}(window));
