/* ─────────────────────────────────────────────────────────────────────────
   Which role this page is speaking as, said out loud.

   The gateway keeps one session per role now — a founder who also mentors is
   signed in as both, in one browser, and neither eviction the other. Every
   request therefore has to say which of the two it is, and the honest answer
   is "whichever document I came from": /mentor is the mentor console, /app and
   /f/<feature> are the founder's, /meeting says so in its own query string.

   The server already reads that off `Referer`, which the browser attaches
   without being asked. This file is the belt to that pair of braces. The
   product is served through a rewrite at the edge, and a referrer is a thing
   an edge, a privacy setting or a future header policy is allowed to remove;
   the day one does, "not your request" comes back and it comes back as a
   mystery. `x-vwp-role` cannot be removed by any of them, because this page
   put it there.

   Same-origin requests only — a custom header on a cross-origin fetch buys a
   CORS preflight and tells somebody else's server who is at this keyboard.

   Loaded before everything else, and deliberately not a module: a module is
   deferred, and a deferred patch is one that misses whatever the page fetched
   while it waited.

   Framed features load this from the gateway, the same way they load
   /assets/attach.js. Opened standalone on their own port it 404s, there is no
   gateway to talk to either, and nothing here is missed.
   ───────────────────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  /* The same table the gateway keeps in roleForUrl(). Two copies, and they are
     allowed to disagree without breaking anything: the server treats an
     unrecognised path as "no hint" rather than as a wrong one. */
  function roleFor(pathname, search) {
    var p = String(pathname || '').replace(/\/{2,}/g, '/').replace(/(.)\/$/, '$1');
    if (p === '/meeting') {
      return /(^|[?&])role=mentor(&|$)/.test(String(search || '')) ? 'mentor' : 'founder';
    }
    if (p === '/mentor' || p.indexOf('/mentor/') === 0) return 'mentor';
    if (p === '/admin' || p.indexOf('/admin/') === 0) return 'admin';
    if (p === '/investor' || p.indexOf('/investor/') === 0) return 'investor';
    if (p === '/intros') return 'founder';
    if (p === '/app' || p.indexOf('/app/') === 0) return 'founder';
    if (p === '/founder' || p.indexOf('/founder/') === 0) return 'founder';
    if (p === '/f' || p.indexOf('/f/') === 0) return 'founder';
    return null;
  }

  var role = roleFor(location.pathname, location.search);
  if (!role || typeof window.fetch !== 'function') return;
  window.VWP_ROLE = role;

  var native = window.fetch;
  window.fetch = function (input, init) {
    try {
      var url = new URL(
        typeof input === 'string' ? input : (input && input.url) || '',
        location.href
      );
      if (url.origin !== location.origin) return native.call(this, input, init);

      /* A Request object carries its own headers, and rebuilding one here
         would mean reproducing every field it holds. Cloning it with the extra
         header is the one operation that cannot lose anything. */
      if (typeof Request !== 'undefined' && input instanceof Request && !init) {
        var next = new Request(input);
        next.headers.set('x-vwp-role', role);
        return native.call(this, next);
      }

      var opts = init ? Object.assign({}, init) : {};
      var headers = new Headers(
        opts.headers || (typeof input !== 'string' && input && input.headers) || undefined
      );
      headers.set('x-vwp-role', role);
      opts.headers = headers;
      return native.call(this, input, opts);
    } catch (e) {
      /* Never let a header stop a request. */
      return native.call(this, input, init);
    }
  };
}());
