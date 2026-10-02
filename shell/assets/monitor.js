/* ValWithProof — browser error tracking (Sentry).
   Loaded first in every portal. Only active on the production domain, so a
   laptop on localhost never reports. The Loader script is tiny: it buffers
   errors immediately and pulls the full SDK only when one happens. */
(function () {
  var host = location.hostname;
  if (!/(^|\.)valwithproof\.com$/.test(host)) return;
  window.sentryOnLoad = function () {
    try {
      Sentry.init({
        environment: 'production',
        sendDefaultPii: false,
        tracesSampleRate: 0,
        /* Noise that is not ours: extensions, and the benign resize warning. */
        ignoreErrors: ['ResizeObserver loop', 'Non-Error promise rejection captured'],
        denyUrls: [/^chrome-extension:\/\//, /^moz-extension:\/\//, /^safari-(web-)?extension:\/\//],
        beforeSend: function (event) {
          /* Drop query strings — reset tokens and meeting ids live there. */
          try { if (event.request && event.request.url) event.request.url = event.request.url.split('?')[0]; } catch (e) {}
          return event;
        }
      });
      Sentry.setTag('portal', (location.pathname.split('/')[1] || 'home'));
    } catch (e) { /* never let monitoring break the page */ }
  };
  var s = document.createElement('script');
  s.src = 'https://js.sentry-cdn.com/256ca999484162432dfed060d5a1ab76.min.js';
  s.crossOrigin = 'anonymous';
  s.async = true;
  (document.head || document.documentElement).appendChild(s);
})();
