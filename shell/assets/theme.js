/* ValWithProof — light and dark.

   Loaded synchronously in the <head> of every document, before any
   stylesheet paints, so a page opened in dark mode never flashes white first.
   It does three things and nothing else:

     1. decides the theme — the person's own choice if they have made one
        (localStorage 'vwp.theme' = 'light' | 'dark'), otherwise the device's
        prefers-color-scheme — and writes it to <html data-theme="…">;
     2. keeps every open document in step: the shell, the Experts frame inside
        it, and any other tab. The storage event reaches other same-origin
        documents; a postMessage reaches the frames of this one;
     3. draws the sun/moon button into the page's top bar (top-level windows
        only — a framed app follows its parent and does not get a second one).

   All colour lives in /assets/theme.css. This file never touches a colour. */
(function () {
  'use strict';
  var KEY = 'vwp.theme';
  var root = document.documentElement;
  var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function stored() {
    try { var v = localStorage.getItem(KEY); return v === 'light' || v === 'dark' ? v : null; }
    catch (e) { return null; }
  }
  function system() { return mq && mq.matches ? 'dark' : 'light'; }
  function current() { return root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'; }

  function apply(theme, from) {
    theme = theme === 'dark' ? 'dark' : 'light';
    root.setAttribute('data-theme', theme);
    root.style.colorScheme = theme;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#000000' : '#FFFFFF');
    paintButtons();
    /* Tell the frames. Same-origin frames also get the storage event, but
       only when the choice was STORED — a system-driven change is not. */
    if (from !== 'parent') {
      var frames = document.querySelectorAll('iframe');
      for (var i = 0; i < frames.length; i++) {
        try { frames[i].contentWindow.postMessage({ type: 'vwp:theme', theme: theme }, '*'); }
        catch (e) { /* a frame that cannot be reached follows on its next load */ }
      }
    }
    try { window.dispatchEvent(new CustomEvent('vwp:theme', { detail: { theme: theme } })); }
    catch (e) { /* old engines */ }
  }

  function set(theme) {
    try {
      if (theme === 'light' || theme === 'dark') localStorage.setItem(KEY, theme);
      else localStorage.removeItem(KEY);
    } catch (e) { /* private mode — the choice lasts this page */ }
    apply(theme === 'light' || theme === 'dark' ? theme : system());
  }

  apply(stored() || system(), 'boot');

  if (mq) {
    var onSys = function () { if (!stored()) apply(system()); };
    if (mq.addEventListener) mq.addEventListener('change', onSys);
    else if (mq.addListener) mq.addListener(onSys);
  }
  window.addEventListener('storage', function (e) {
    if (e.key === KEY) apply(stored() || system());
  });
  window.addEventListener('message', function (e) {
    var d = e.data;
    if (!d || d.type !== 'vwp:theme') return;
    if (e.origin !== window.location.origin && e.source !== window.parent) return;
    apply(d.theme, 'parent');
  });
  /* A frame that loads after the parent changed theme asks once. */
  if (window.parent !== window) {
    try { var pt = window.parent.document.documentElement.getAttribute('data-theme'); if (pt) apply(pt, 'parent'); }
    catch (e) { /* cross-origin parent — its postMessage will arrive */ }
  }

  window.vwpTheme = {
    get: current,
    set: set,
    toggle: function () { set(current() === 'dark' ? 'light' : 'dark'); },
  };

  /* ── the button ──────────────────────────────────────────────────────── */
  var SUN = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.6v2.2M12 19.2v2.2M4.4 4.4l1.6 1.6M18 18l1.6 1.6M2.6 12h2.2M19.2 12h2.2M4.4 19.6 6 18M18 6l1.6-1.6"/></svg>';
  var MOON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.2 14.6A8.4 8.4 0 0 1 9.4 3.8a8.4 8.4 0 1 0 10.8 10.8Z"/></svg>';

  function paintButtons() {
    var dark = current() === 'dark';
    var bs = document.querySelectorAll('.vwp-theme-btn');
    for (var i = 0; i < bs.length; i++) {
      bs[i].innerHTML = dark ? SUN : MOON;
      bs[i].setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
      bs[i].setAttribute('title', dark ? 'Light mode' : 'Dark mode');
      bs[i].setAttribute('aria-pressed', dark ? 'true' : 'false');
    }
  }

  function makeButton(floating) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'vwp-theme-btn' + (floating ? ' is-floating' : '');
    b.addEventListener('click', function (e) { e.preventDefault(); window.vwpTheme.toggle(); });
    return b;
  }

  /* Top bars across the product, in the order they are looked for. React
     portals draw theirs after this script runs, so it keeps looking. */
  var SLOTS = ['[data-theme-slot]', '.topbar-in', 'header.topbar', '.sitebar'];
  function mount() {
    if (window.parent !== window) return true;       // framed: the parent has one
    if (document.querySelector('.vwp-theme-btn:not(.is-floating)')) return true;
    for (var i = 0; i < SLOTS.length; i++) {
      var slot = document.querySelector(SLOTS[i]);
      if (slot) {
        var f = document.querySelector('.vwp-theme-btn.is-floating');
        if (f) f.remove();
        slot.appendChild(makeButton(false));
        paintButtons();
        return true;
      }
    }
    return false;
  }

  function start() {
    if (mount()) { watch(); return; }
    var tries = 0;
    var t = setInterval(function () {
      if (mount() || ++tries > 40) {
        clearInterval(t);
        if (!document.querySelector('.vwp-theme-btn') && window.parent === window && document.body) {
          document.body.appendChild(makeButton(true));
          paintButtons();
        }
        watch();
      }
    }, 150);
  }

  /* A React re-render can replace the top bar and take the button with it. */
  function watch() {
    if (window.parent !== window || !window.MutationObserver || !document.body) return;
    var pending = false;
    new MutationObserver(function () {
      if (pending) return;
      pending = true;
      setTimeout(function () {
        pending = false;
        if (!document.querySelector('.vwp-theme-btn:not(.is-floating)')) mount();
      }, 60);
    }).observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
