/* ValWithProof — "How it works" diagrams, one per feature.

   A card at the top of every founder route (Browse mentors, Idea dashboard,
   Generate reports, Experts, APIs, Investor Pitch) that draws the feature as
   a flow: who does what, in what order, and what happens when it goes wrong.
   Collapsible; the choice is remembered per feature in localStorage.

   It follows the shell's router by watching the sidebar's aria-current, so it
   needs no hook into shell.js and cannot break routing if it fails. */
(function () {
  'use strict';

  var I = {
    user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    card: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M15 8h2M15 12h2M7 16h10"/>',
    cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/><path d="m9 16 2 2 4-4"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    video: '<path d="m22 8-6 4 6 4V8Z"/><rect x="2" y="6" width="14" height="12" rx="2"/>',
    pen: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    zap: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8Z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
    chart: '<path d="M3 3v18h18"/><path d="M7 16v-4M12 16V8M17 16v-7"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6"/><path d="M9 13h6M9 17h4"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
    layers: '<path d="m12 2 10 5-10 5L2 7Z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    flag: '<path d="M4 22V4"/><path d="M4 4c3-2 6 2 9 0s7 0 7 0v10s-4-2-7 0-6-2-9 0"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    hand: '<path d="M18 11V6a2 2 0 0 0-4 0v5"/><path d="M14 10V4a2 2 0 0 0-4 0v6"/><path d="M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/>',
    lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
    sparkle: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8"/>'
  };

  /* who: you | engine | mentor | investor | both */
  var FLOWS = {
    mentors: {
      title: 'Browse mentors',
      lede: 'From the verified catalog to a confirmed meeting. You never pay a mentor directly, and you never pay for a meeting that does not happen.',
      steps: [
        { who: 'you', icon: 'grid', t: 'Browse the catalog', d: 'Every mentor is verified by an administrator before they appear here.' },
        { who: 'you', icon: 'card', t: 'Open a profile', d: 'Rating, experience, meetings delivered, availability and reviews.' },
        { who: 'you', icon: 'cal', t: 'Book a session', d: 'Pick a slot and pay the listed price. The slot is held for you.' },
        { who: 'mentor', icon: 'check', t: 'Mentor answers', d: 'Accepts your slot or offers another one.', alt: 'Declined → automatic full refund' },
        { who: 'both', icon: 'video', t: 'Meet', d: 'The meeting room opens with your brief; Google Meet opens alongside.' }
      ]
    },
    home: {
      title: 'Idea dashboard',
      lede: 'One idea, written once, runs through every engine. Nothing reaches a mentor until you switch that idea on.',
      steps: [
        { who: 'you', icon: 'pen', t: 'Describe the idea', d: 'The customer, the problem and how it is delivered — in plain English.' },
        { who: 'you', icon: 'zap', t: 'Validate my idea', d: 'The same text is handed to each engine. No retyping.' },
        { who: 'engine', icon: 'layers', t: 'Three engines run', par: [
          { icon: 'chart', t: 'Reports', d: 'Scored against real records' },
          { icon: 'link', t: 'APIs', d: 'Capabilities → ranked APIs' },
          { icon: 'users', t: 'Experts', d: 'Ranked mentor shortlist' }
        ] },
        { who: 'you', icon: 'list', t: 'Your journey is kept', d: 'Every result is saved against the idea, so you can come back to it.' },
        { who: 'you', icon: 'share', t: 'Share per idea', d: 'Switch on a single idea to let mentors read it. Off by default.' }
      ]
    },
    reports: {
      title: 'Generate reports',
      lede: 'A score you can check: arithmetic on records that exist. No language model invents a number.',
      steps: [
        { who: 'you', icon: 'pen', t: 'Your idea', d: 'Taken from the Idea dashboard — the only input.' },
        { who: 'engine', icon: 'search', t: 'Find similar records', d: 'Hybrid lexical + semantic retrieval over 278,288 real records.' },
        { who: 'engine', icon: 'chart', t: 'Score the evidence', d: 'The matched records are weighed into a validation score and its reasons.' },
        { who: 'you', icon: 'file', t: 'Read the report', d: 'Score, evidence and what it is based on, in one page.' },
        { who: 'you', icon: 'download', t: 'Download', d: 'Export the report as a PDF to share with a co-founder or mentor.' }
      ]
    },
    experts: {
      title: 'Experts',
      lede: 'Your brief is matched to operators who have shipped something like it — booked in advance, or rung right now.',
      steps: [
        { who: 'you', icon: 'pen', t: 'Write a brief', d: 'What you are stuck on, your stage and your market.' },
        { who: 'engine', icon: 'list', t: 'Rank mentors', d: 'Skill, domain depth, reliability and schedule fit.' },
        { who: 'you', icon: 'cal', t: 'Book or ring', d: 'Scheduled: offer a slot and pay. Instant: ring a mentor who is online.' },
        { who: 'mentor', icon: 'check', t: 'Mentor answers', d: 'Accepts, offers another slot, or says when they will start (2, 5 or 10 min).', alt: 'Declined or no-show → full refund' },
        { who: 'mentor', icon: 'lock', t: 'NDA, then your brief', d: 'The mentor confirms the confidentiality agreement before reading it.' },
        { who: 'both', icon: 'video', t: 'Meeting room', d: 'Your brief in the room, Google Meet alongside.' }
      ]
    },
    apis: {
      title: 'APIs',
      lede: 'What your idea needs to be built, matched to real APIs. Runs on bundled data — no keys required.',
      steps: [
        { who: 'you', icon: 'pen', t: 'Your idea', d: 'Taken from the Idea dashboard.' },
        { who: 'engine', icon: 'sparkle', t: 'Find capabilities', d: 'What the product implies it needs: payments, sign-in, notifications…' },
        { who: 'engine', icon: 'search', t: 'Match the catalogue', d: 'Each capability matched to real APIs from a catalogue of 76.' },
        { who: 'engine', icon: 'list', t: 'Rank by fit', d: 'Ordered by what your product actually needs, with the reason for each.' },
        { who: 'you', icon: 'download', t: 'Compare & export', d: 'Pick your stack and take the list with you.' }
      ]
    },
    pitch: {
      title: 'Investor Pitch',
      lede: 'Put a validated idea in front of investors without giving away how to reach you until you say so.',
      steps: [
        { who: 'you', icon: 'flag', t: 'Register the idea', d: 'Your validation report goes with it.' },
        { who: 'investor', icon: 'eye', t: 'Investors read it', d: 'Investor accounts are created by an administrator. Your contact details stay hidden.' },
        { who: 'investor', icon: 'hand', t: 'Meeting requested', d: 'An investor asks to meet you.' },
        { who: 'you', icon: 'check', t: 'You approve', d: 'Only then are your contact details shared.', alt: 'Decline → nothing is shared' }
      ]
    }
  };

  var WHO = { you: 'You', engine: 'ValWithProof', mentor: 'Mentor', investor: 'Investor', both: 'You + mentor' };

  function svg(name, size) {
    return '<svg width="' + (size || 16) + '" height="' + (size || 16) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (I[name] || '') + '</svg>';
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function key(route) { return 'vwp.flow.' + route; }
  /* Open by default on a laptop, folded by default on a phone, where the
     diagram would push the feature itself below the fold. */
  function isHidden(route) {
    var v = null;
    try { v = localStorage.getItem(key(route)); } catch (e) {}
    if (v === 'hide') return true;
    if (v === 'show') return false;
    return window.matchMedia && window.matchMedia('(max-width: 700px)').matches;
  }
  function setHidden(route, h) { try { localStorage.setItem(key(route), h ? 'hide' : 'show'); } catch (e) {} }

  function render(route) {
    var f = FLOWS[route];
    if (!f) return null;
    var el = document.createElement('section');
    el.className = 'vflow';
    el.setAttribute('data-flow', route);
    el.setAttribute('aria-label', 'How ' + f.title + ' works');

    var steps = f.steps.map(function (s, i) {
      var body;
      if (s.par) {
        body = '<div class="vf-par">' + s.par.map(function (p) {
          return '<div class="vf-pi"><span class="vf-pico">' + svg(p.icon, 14) + '</span><span><b>' + esc(p.t) + '</b><em>' + esc(p.d) + '</em></span></div>';
        }).join('') + '</div>';
      } else {
        body = '<p class="vf-d">' + esc(s.d) + '</p>';
      }
      return '<li class="vf-step" data-who="' + s.who + '">' +
        '<div class="vf-top"><span class="vf-ico">' + svg(s.icon, 16) + '</span><span class="vf-n">' + (i + 1) + '</span></div>' +
        '<span class="vf-who">' + WHO[s.who] + '</span>' +
        '<h4 class="vf-t">' + esc(s.t) + '</h4>' + body +
        (s.alt ? '<p class="vf-alt"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>' + esc(s.alt) + '</p>' : '') +
        '</li>';
    }).join('');

    el.innerHTML =
      '<div class="vf-head">' +
        '<div class="vf-hl"><span class="vf-badge">How it works</span><h3>' + esc(f.title) + '</h3></div>' +
        '<button type="button" class="vf-toggle" aria-expanded="true">' +
          '<span class="vf-tl">Hide</span>' +
          '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m18 15-6-6-6 6"/></svg>' +
        '</button>' +
      '</div>' +
      '<div class="vf-body">' +
        '<p class="vf-lede">' + esc(f.lede) + '</p>' +
        '<ol class="vf-steps" style="--n:' + f.steps.length + '">' + steps + '</ol>' +
        '<div class="vf-key" aria-hidden="true">' +
          ['you', 'engine', 'mentor', 'investor'].filter(function (w) {
            return f.steps.some(function (s) { return s.who === w || (w === 'mentor' && s.who === 'both'); });
          }).map(function (w) { return '<span data-who="' + w + '"><i></i>' + WHO[w] + '</span>'; }).join('') +
        '</div>' +
      '</div>';

    var btn = el.querySelector('.vf-toggle');
    function apply(h) {
      el.classList.toggle('is-collapsed', h);
      btn.setAttribute('aria-expanded', h ? 'false' : 'true');
      btn.querySelector('.vf-tl').textContent = h ? 'Show' : 'Hide';
    }
    apply(isHidden(route));
    btn.addEventListener('click', function () {
      var h = !el.classList.contains('is-collapsed');
      setHidden(route, h); apply(h);
    });
    return el;
  }

  var shown = null;
  function sync() {
    var cur = document.querySelector('#nav .nav-item[aria-current="page"]');
    var route = cur ? cur.getAttribute('data-route') : null;
    if (route === shown && document.querySelector('.vflow[data-flow="' + route + '"]')) return;
    document.querySelectorAll('.vflow').forEach(function (n) { n.remove(); });
    shown = route;
    var node = render(route);
    if (!node) return;
    if (route === 'home') {
      var hero = document.querySelector('#home .hero');
      if (hero && hero.parentNode) hero.parentNode.insertBefore(node, hero.nextSibling);
    } else {
      var wrap = document.getElementById('frameWrap');
      if (wrap) wrap.insertBefore(node, wrap.firstChild);
    }
  }

  function start() {
    var nav = document.getElementById('nav');
    if (!nav) return;
    sync();
    new MutationObserver(sync).observe(nav, { subtree: true, attributes: true, attributeFilter: ['aria-current'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();

  window.VWPFlows = { FLOWS: FLOWS, sync: sync };
})();
