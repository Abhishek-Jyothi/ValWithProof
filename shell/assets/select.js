/* ValWithProof — dropdown lists drawn by the page, not the browser (Oct 2026).

   A native <select>'s open list is painted by the browser and the operating
   system, and each one honours a different subset of CSS: Chrome on Windows
   drew the mentor's time pickers as a white sheet with white text in dark
   mode, and `color-scheme` plus option colours fixed it on one machine and
   not on the next. So the list is no longer the browser's.

   The <select> stays exactly where it is — same markup, same value, same
   React onChange, same form submission, same keyboard arrows on a closed
   control. Only the moment it would OPEN is intercepted: a themed listbox is
   drawn under it, and picking a row sets selectedIndex and fires the same
   `input` + `change` events a real pick would, which is what React listens
   to. Multi-selects and list-boxes (size > 1) are left native.

   Loaded on every page by /assets/theme.js, and directly by the meeting room.
   Event delegation on document, so selects React renders later are covered. */
(function () {
  if (window.__vwpSelect || typeof document === 'undefined') return;
  window.__vwpSelect = true;

  var CSS = ''
    + '.vwp-sel-pop{position:fixed;z-index:2147483000;box-sizing:border-box;overflow-y:auto;'
    + 'background:var(--th-surface,#fff);color:var(--th-ink,#000);border:1px solid var(--th-line,#E7E9EC);'
    + 'border-radius:10px;padding:4px;box-shadow:0 12px 32px rgba(0,0,0,.18),0 2px 6px rgba(0,0,0,.08);'
    + 'font:inherit;font-size:14px;line-height:1.3;outline:none;overscroll-behavior:contain;'
    + 'animation:vwpSelIn .12s ease-out}'
    + '@keyframes vwpSelIn{from{opacity:0;transform:translateY(-3px)}to{opacity:1;transform:none}}'
    + '.vwp-sel-opt{display:flex;align-items:center;gap:8px;padding:8px 10px 8px 28px;border-radius:7px;'
    + 'cursor:pointer;white-space:nowrap;position:relative;user-select:none;-webkit-user-select:none}'
    + '.vwp-sel-opt.is-active{background:var(--th-hover,#F0F2F4)}'
    + '.vwp-sel-opt.is-sel{font-weight:600}'
    + '.vwp-sel-opt.is-sel::before{content:"";position:absolute;left:10px;top:50%;width:9px;height:5px;'
    + 'border-left:2px solid #16B8B0;border-bottom:2px solid #16B8B0;transform:translateY(-70%) rotate(-45deg)}'
    + '.vwp-sel-opt.is-dis{opacity:.4;cursor:default}'
    + '.vwp-sel-grp{padding:8px 10px 4px;font-size:11.5px;font-weight:600;letter-spacing:.04em;'
    + 'text-transform:uppercase;color:var(--th-muted,#54667D)}'
    + ':root[data-theme="dark"] .vwp-sel-pop{background:#0A0A0A;color:#FAFAFA;border-color:#262626;'
    + 'box-shadow:0 12px 32px rgba(0,0,0,.6)}'
    + ':root[data-theme="dark"] .vwp-sel-opt.is-active{background:#262626}'
    + ':root[data-theme="dark"] .vwp-sel-grp{color:#A3A3A3}'
    /* The meeting room is always dark and does not load theme.css. */
    + '.vwp-sel-dark .vwp-sel-pop,.vwp-sel-pop.vwp-sel-dark{background:#0A0A0A;color:#FAFAFA;border-color:#262626}'
    + '.vwp-sel-pop.vwp-sel-dark .vwp-sel-opt.is-active{background:#262626}'
    + '@media (prefers-reduced-motion:reduce){.vwp-sel-pop{animation:none}}';

  function injectCss() {
    if (document.getElementById('vwp-sel-css')) return;
    var st = document.createElement('style');
    st.id = 'vwp-sel-css';
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  var pop = null, cur = null, rows = [], active = -1, typed = '', typedAt = 0;

  function eligible(sel) {
    return sel && sel.tagName === 'SELECT' && !sel.multiple && !(sel.size > 1)
      && !sel.disabled && !sel.hasAttribute('data-native');
  }

  function choose(idx) {
    var sel = cur;
    if (!sel) return;
    var o = sel.options[idx];
    if (!o || o.disabled) return;
    close(true);
    if (sel.selectedIndex === idx) return;
    sel.selectedIndex = idx;
    sel.dispatchEvent(new Event('input', { bubbles: true }));
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function setActive(i, scroll) {
    if (active >= 0 && rows[active]) rows[active].el.classList.remove('is-active');
    active = i;
    var r = rows[active];
    if (!r) return;
    r.el.classList.add('is-active');
    pop.setAttribute('aria-activedescendant', r.el.id);
    if (scroll) {
      var top = r.el.offsetTop, bottom = top + r.el.offsetHeight;
      if (top < pop.scrollTop) pop.scrollTop = top - 4;
      else if (bottom > pop.scrollTop + pop.clientHeight) pop.scrollTop = bottom - pop.clientHeight + 4;
    }
  }

  function step(from, dir) {
    for (var i = from + dir; i >= 0 && i < rows.length; i += dir) {
      if (!rows[i].dis) return i;
    }
    return from;
  }

  function place(sel) {
    var r = sel.getBoundingClientRect();
    var vh = window.innerHeight, vw = window.innerWidth;
    var below = vh - r.bottom - 8, above = r.top - 8;
    var want = Math.min(320, pop.scrollHeight + 2);
    var up = below < Math.min(want, 200) && above > below;
    var h = Math.max(120, Math.min(want, up ? above : below));
    pop.style.maxHeight = h + 'px';
    pop.style.minWidth = Math.max(r.width, 120) + 'px';
    var w = pop.offsetWidth;
    var left = Math.min(Math.max(8, r.left), Math.max(8, vw - w - 8));
    pop.style.left = left + 'px';
    pop.style.top = (up ? Math.max(8, r.top - 4 - Math.min(h, pop.offsetHeight)) : r.bottom + 4) + 'px';
  }

  function open(sel) {
    injectCss();
    close(false);
    cur = sel;
    pop = document.createElement('div');
    pop.className = 'vwp-sel-pop';
    pop.setAttribute('role', 'listbox');
    pop.tabIndex = -1;
    if (!document.documentElement.getAttribute('data-theme')
        && getComputedStyle(document.body).backgroundColor.match(/^rgba?\((\d+), ?(\d+), ?(\d+)/)) {
      var m = getComputedStyle(document.body).backgroundColor.match(/(\d+), ?(\d+), ?(\d+)/);
      if (m && (+m[1] + +m[2] + +m[3]) < 180) pop.classList.add('vwp-sel-dark');
    }
    rows = []; active = -1;
    var uid = 'vwpsel' + Math.random().toString(36).slice(2, 7);
    var lastGroup = null;
    for (var i = 0; i < sel.options.length; i += 1) {
      var o = sel.options[i];
      if (o.hidden) continue;
      var g = o.parentNode && o.parentNode.tagName === 'OPTGROUP' ? o.parentNode : null;
      if (g && g !== lastGroup) {
        var gl = document.createElement('div');
        gl.className = 'vwp-sel-grp';
        gl.textContent = g.label;
        pop.appendChild(gl);
      }
      lastGroup = g;
      var el = document.createElement('div');
      el.className = 'vwp-sel-opt' + (i === sel.selectedIndex ? ' is-sel' : '')
        + ((o.disabled || (g && g.disabled)) ? ' is-dis' : '');
      el.id = uid + '-' + i;
      el.setAttribute('role', 'option');
      el.setAttribute('aria-selected', i === sel.selectedIndex ? 'true' : 'false');
      el.textContent = o.label || o.text;
      el.dataset.idx = String(i);
      pop.appendChild(el);
      rows.push({ el: el, idx: i, dis: Boolean(o.disabled || (g && g.disabled)), text: (o.text || '').toLowerCase() });
    }
    pop.addEventListener('mousedown', function (e) { e.preventDefault(); });
    pop.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('.vwp-sel-opt') : null;
      if (t && !t.classList.contains('is-dis')) choose(+t.dataset.idx);
    });
    pop.addEventListener('mousemove', function (e) {
      var t = e.target.closest ? e.target.closest('.vwp-sel-opt') : null;
      if (!t) return;
      for (var k = 0; k < rows.length; k += 1) if (rows[k].el === t && !rows[k].dis && k !== active) setActive(k, false);
    });
    document.body.appendChild(pop);
    sel.setAttribute('aria-expanded', 'true');
    place(sel);
    var start = -1;
    for (var j = 0; j < rows.length; j += 1) if (rows[j].idx === sel.selectedIndex) start = j;
    setActive(start >= 0 ? start : step(-1, 1), false);
    if (rows[active]) pop.scrollTop = Math.max(0, rows[active].el.offsetTop - pop.clientHeight / 2 + 18);
    window.addEventListener('resize', onAway);
    window.addEventListener('scroll', onScroll, true);
  }

  function close(refocus) {
    if (!pop) return;
    var sel = cur;
    pop.remove();
    pop = null; cur = null; rows = []; active = -1;
    window.removeEventListener('resize', onAway);
    window.removeEventListener('scroll', onScroll, true);
    if (sel) {
      sel.setAttribute('aria-expanded', 'false');
      if (refocus) { try { sel.focus({ preventScroll: true }); } catch (e) { sel.focus(); } }
    }
  }

  function onAway() { close(false); }
  function onScroll(e) { if (pop && e.target !== pop && !pop.contains(e.target)) close(false); }

  function selectFrom(e) {
    var t = e.target;
    return t && t.closest ? t.closest('select') : null;
  }

  /* ── opening ── mouse */
  document.addEventListener('mousedown', function (e) {
    if (pop && !pop.contains(e.target) && selectFrom(e) !== cur) close(false);
    var sel = selectFrom(e);
    if (!eligible(sel) || e.button !== 0) return;
    e.preventDefault();                    // no native list
    if (cur === sel) { close(true); return; }
    try { sel.focus({ preventScroll: true }); } catch (x) { sel.focus(); }
    open(sel);
  }, true);

  /* ── opening ── touch: a tap opens ours; a drag still scrolls the page */
  var touch = null;
  document.addEventListener('touchstart', function (e) {
    if (pop && !pop.contains(e.target) && selectFrom(e) !== cur) close(false);
    var sel = selectFrom(e);
    touch = eligible(sel) && e.touches.length === 1
      ? { sel: sel, x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
  }, { capture: true, passive: true });
  document.addEventListener('touchmove', function (e) {
    if (!touch) return;
    var t = e.touches[0];
    if (Math.abs(t.clientX - touch.x) > 8 || Math.abs(t.clientY - touch.y) > 8) touch = null;
  }, { capture: true, passive: true });
  document.addEventListener('touchend', function (e) {
    if (!touch) return;
    var sel = touch.sel; touch = null;
    if (selectFrom(e) !== sel) return;
    e.preventDefault();                    // stops the synthetic click → native picker
    if (cur === sel) { close(false); return; }
    open(sel);
  }, { capture: true, passive: false });
  /* Belt and braces: some browsers open the picker on click, not mousedown. */
  document.addEventListener('click', function (e) {
    var sel = selectFrom(e);
    if (eligible(sel) && e.detail > 0) e.preventDefault();
  }, true);

  /* ── keyboard ── */
  document.addEventListener('keydown', function (e) {
    if (pop) {
      var k = e.key;
      if (k === 'ArrowDown') { e.preventDefault(); setActive(step(active, 1), true); }
      else if (k === 'ArrowUp') { e.preventDefault(); setActive(step(active, -1), true); }
      else if (k === 'Home') { e.preventDefault(); setActive(step(-1, 1), true); }
      else if (k === 'End') { e.preventDefault(); setActive(step(rows.length, -1), true); }
      else if (k === 'PageDown') { e.preventDefault(); for (var a = 0; a < 8; a += 1) setActive(step(active, 1), false); setActive(active, true); }
      else if (k === 'PageUp') { e.preventDefault(); for (var b = 0; b < 8; b += 1) setActive(step(active, -1), false); setActive(active, true); }
      else if (k === 'Enter' || k === ' ') {
        if (k === ' ' && typed && Date.now() - typedAt < 700) return;
        e.preventDefault(); if (rows[active]) choose(rows[active].idx);
      }
      else if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); }
      else if (k === 'Tab') { close(false); }
      else if (k.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        var now = Date.now();
        typed = (now - typedAt < 700 ? typed : '') + k.toLowerCase(); typedAt = now;
        for (var n = 1; n <= rows.length; n += 1) {
          var r = rows[(active + n) % rows.length];
          if (!r.dis && r.text.indexOf(typed) === 0) { setActive((active + n) % rows.length, true); break; }
        }
      }
      return;
    }
    var sel = e.target;
    if (!eligible(sel)) return;
    /* The keys that would open the native list. Arrows on a closed control
       still change the value natively, as they always did. */
    if (e.key === ' ' || e.key === 'Enter' || e.key === 'F4'
        || (e.altKey && (e.key === 'ArrowDown' || e.key === 'ArrowUp'))) {
      e.preventDefault();
      open(sel);
    }
  }, true);

  /* A React re-render can remove the select underneath an open list. */
  setInterval(function () { if (cur && !document.contains(cur)) close(false); }, 400);
})();
