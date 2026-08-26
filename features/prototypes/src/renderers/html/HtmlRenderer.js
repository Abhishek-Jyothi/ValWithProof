import { resolveComponent } from '../aliases.js';
import { FULL_CSS as CSS } from '../styles.js';
import { contentFor } from '../sample.js';

/**
 * String renderer. Produces one self-contained HTML file containing every
 * generated screen, a device toggle, the site map and the user flows.
 *
 * It implements ~25 primitives; every other component name is mapped onto one
 * of them by the alias table, and anything unmapped renders as a labelled
 * wireframe block instead of failing.
 */

const esc = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const times = (n, fn) => Array.from({ length: Math.max(0, n) }, (_, i) => fn(i)).join('');
const label = (props, fallback) => esc(props.title || fallback);

/* ------------------------------------------------------------- primitives */

const P = {
  Nav: (p, ctx) => `
    <nav class="pg-nav">
      <span class="pg-brand">${esc(p.brand || ctx.spec.meta.productName)}</span>
      <span class="pg-nav-links">${(ctx.spec.navigation.header.items || []).map((i) => `<a href="#${esc(i.id)}">${esc(i.label)}</a>`).join('')}</span>
      <span class="pg-nav-actions">${(ctx.spec.navigation.header.actions || []).map((a) => `<button class="pg-btn ${a.variant === 'primary' ? 'pg-btn-primary' : 'pg-btn-ghost'}">${esc(a.label)}</button>`).join('')}</span>
    </nav>`,

  Footer: (p, ctx) => `
    <footer class="pg-footer">
      <span>${esc(p.brand || ctx.spec.meta.productName)}</span>
      <span>${(ctx.spec.navigation.footer || []).map((i) => `<a href="#${esc(i.id)}">${esc(i.label)}</a>`).join('')}</span>
    </footer>`,

  Hero: (p) => {
    if (p.variant === 'search') {
      return `<section class="pg-hero pg-hero-search">
        <h1>${esc(p.title)}</h1>
        <div class="pg-searchrow"><span class="pg-input">${esc(p.placeholder || 'Search')}</span><button class="pg-btn pg-btn-primary">${esc(p.cta || 'Search')}</button></div>
      </section>`;
    }
    if (p.variant === 'compare') {
      return `<section class="pg-hero"><h2>${esc(p.title)}</h2>
        <div class="pg-split2"><div class="pg-card pg-muted">${esc(p.left || 'Before')}</div><div class="pg-card">${esc(p.right || 'After')}</div></div></section>`;
    }
    if (p.variant === 'demo') {
      return `<section class="pg-hero"><h2>${esc(p.title)}</h2>
        <div class="pg-card pg-demo"><span class="pg-input">Paste your input</span><button class="pg-btn pg-btn-primary">${esc(p.cta || 'Run')}</button><div class="pg-skeleton"></div></div></section>`;
    }
    // The theme's hero trait decides what sits under the headline. This is the
    // one place a token cannot do the job alone: a metric hero needs numbers in
    // the DOM and a split hero needs a second column to split into.
    const media = p.heroMedia || 'none';
    const extra =
      media === 'stats'
        ? `<div class="pg-hero-stats">${times(3, (i) => `<span><b>${['98%', '12k', '4.8'][i]}</b><small>${['Uptime', 'Active users', 'Rating'][i]}</small></span>`)}</div>`
        : media === 'proof'
          ? `<div class="pg-hero-proof">${['Verified providers', 'Data encrypted', 'Cancel anytime'].map((t) => `<span>${t}</span>`).join('')}</div>`
          : media === 'image' || media === 'illustration' || media === 'panel'
            ? '<div class="pg-hero-media"></div>'
            : '';

    const copy = `<div class="pg-hero-copy">
      <h1>${esc(p.title)}</h1>
      <p class="pg-sub">${esc(p.subtitle || '')}</p>
      <div class="pg-btnrow"><button class="pg-btn pg-btn-primary">${esc(p.primaryCta || 'Get started')}</button>${p.secondaryCta ? `<button class="pg-btn pg-btn-ghost">${esc(p.secondaryCta)}</button>` : ''}</div>
      ${media === 'stats' || media === 'proof' ? extra : ''}
    </div>`;

    return `<section class="pg-hero">${copy}${media === 'stats' || media === 'proof' ? '' : extra}</section>`;
  },

  CtaBanner: (p) => `<section class="pg-cta ${p.variant === 'secondary' ? 'pg-cta-alt' : ''}"><h3>${esc(p.title)}</h3><button class="pg-btn pg-btn-primary">${esc(p.cta || 'Get started')}</button></section>`,

  PricingTable: (p) => `<section class="pg-block"><h3>${label(p, 'Pricing')}</h3>
    <div class="pg-grid pg-grid-3">${(p.plans || ['Free', 'Pro', 'Team']).map((plan, i) => `
      <div class="pg-card pg-price ${i === 1 ? 'pg-price-featured' : ''}"><strong>${esc(plan)}</strong><span class="pg-amount">₹${(i * 999) || 0}<small>/mo</small></span>
      ${times(3, () => '<div class="pg-line"></div>')}<button class="pg-btn ${i === 1 ? 'pg-btn-primary' : 'pg-btn-ghost'}">Choose ${esc(plan)}</button></div>`).join('')}
    </div></section>`,

  /* ── the landing page's own content ────────────────────────────────────
     Every variant below used to render grey skeleton bars: "How it works" was
     three numbered cards with two `pg-line` divs in each, "Why <product>" was
     an empty circle over two more, the FAQ said "Question 1 / Question 2".
     That is a wireframe, and the thing a founder does with a prototype is show
     it to somebody — at which point the first minute goes on explaining that
     the grey bars are not the product.

     `ctx.content.copy(kind, i)` supplies real sentences, chosen from the same
     vertical the rest of the pipeline already inferred. Nothing in it asserts
     anything about a market; it is set dressing, and it is replaced the moment
     the founder writes their own. The skeleton bars remain as the fallback for
     a vertical with no bank, because a grey bar is still better than the words
     "Point 1". */
  ItemsBlock: (p, ctx) => {
    const count = p.items && typeof p.items === 'number' ? p.items : Array.isArray(p.items) ? p.items.length : 3;
    const items = Array.isArray(p.items) ? p.items : null;
    const cell = (i) => (items ? esc(items[i]) : '');
    const copy = ctx?.content?.copy ?? (() => null);
    const pick = ctx?.content?.pick ?? (() => '');
    if (p.variant === 'accordion') {
      return `<section class="pg-block"><h3>${label(p, 'FAQ')}</h3>${times(count, (i) => {
        const q = copy('question', i);
        return `<div class="pg-row pg-faq"><span>${esc(q || `Question ${i + 1}`)}</span><span class="pg-chev">+</span></div>`;
      })}</section>`;
    }
    if (p.variant === 'strip' || p.variant === 'logos') {
      return `<section class="pg-strip">${times(count, (i) => `<span class="pg-chip">${cell(i) || (p.variant === 'logos' ? 'Logo' : 'Point ' + (i + 1))}</span>`)}</section>`;
    }
    if (p.variant === 'stats') {
      return `<section class="pg-strip pg-stats">${times(count, (i) => `<span class="pg-stat"><b>1,${i}42</b><small>${cell(i) || 'Metric'}</small></span>`)}</section>`;
    }
    if (p.variant === 'quotes') {
      return `<section class="pg-block"><h3>${label(p, 'What people say')}</h3><div class="pg-grid pg-grid-3">${times(count, (i) => {
        const q = copy('quote', i);
        if (!q) return `<div class="pg-card"><div class="pg-avatar"></div>${times(2, () => '<div class="pg-line"></div>')}</div>`;
        return `<div class="pg-card pg-quote"><div class="pg-avatar"></div>` +
          `<p class="pg-quotetext">&ldquo;${esc(q[0])}&rdquo;</p>` +
          `<span class="pg-cardsub">${esc(pick('person', i) || 'Early user')} · ${esc(q[1])}</span></div>`;
      })}</div></section>`;
    }
    if (p.variant === 'offers') {
      return `<section class="pg-block"><h3>${label(p, 'Offers')}</h3><div class="pg-grid pg-grid-3">${times(count, (i) => `<div class="pg-card pg-offer"><strong>SAVE${i + 1}0</strong><div class="pg-line"></div></div>`)}</div></section>`;
    }
    if (p.variant === 'steps') {
      return `<section class="pg-block"><h3>${label(p, 'How it works')}</h3><div class="pg-grid pg-grid-3">${times(p.steps || count, (i) => {
        const step = copy('step', i);
        const body = step
          ? `<strong>${esc(step[0])}</strong><span class="pg-cardsub">${esc(step[1])}</span>`
          : `<div class="pg-line"></div><div class="pg-line pg-short"></div>`;
        return `<div class="pg-card pg-stepcard"><span class="pg-step">${i + 1}</span>${body}</div>`;
      })}</div></section>`;
    }
    return `<section class="pg-block"><h3>${label(p, '')}</h3><div class="pg-grid pg-grid-3">${times(count, (i) => {
      const benefit = copy('benefit', i);
      const body = benefit
        ? `<strong>${esc(benefit[0])}</strong><span class="pg-cardsub">${esc(benefit[1])}</span>`
        : `<div class="pg-line"></div><div class="pg-line pg-short"></div>`;
      return `<div class="pg-card"><div class="pg-icon"></div>${body}</div>`;
    })}</div></section>`;
  },

  CardGrid: (p, ctx) => {
    const pick = ctx?.content?.pick ?? (() => '');
    const count = p.cards || p.options || p.items || 6;
    const columns = p.columns || (p.variant === 'rail' ? 4 : 3);
    const cls = p.variant === 'rail' ? 'pg-rail' : `pg-grid pg-grid-${columns}`;
    const card = (i) => {
      if (p.variant === 'avatars') return `<div class="pg-card pg-center"><div class="pg-avatar"></div><div class="pg-line pg-short"></div></div>`;
      if (p.variant === 'media') return `<div class="pg-thumb"></div>`;
      if (p.variant === 'choice') {
        return `<div class="pg-card pg-choice"><div class="pg-icon"></div><strong>${esc(pick('item', i))}</strong></div>`;
      }
      /* A card with a real name, a real-looking price and a sub-line beats a
         card that says "Item 3" over a grey rectangle — the placeholder is the
         thing people notice when you show them a prototype. */
      const name = p.itemLabel ? `${esc(p.itemLabel)} ${i + 1}` : esc(pick('item', i));
      const sub = esc(pick('entity', i + 1));
      const price = esc(pick('price', i));
      return `<div class="pg-card"><div class="pg-thumb"></div><strong>${name}</strong>` +
        `<span class="pg-cardsub">${sub}</span>` +
        (price ? `<span class="pg-cardprice">${price}</span>` : '<div class="pg-line pg-short"></div>') +
        `</div>`;
    };
    return `<section class="pg-block">${p.title ? `<h3>${esc(p.title)}</h3>` : ''}<div class="${cls}">${times(count, card)}</div></section>`;
  },

  Header: (p) => {
    if (p.variant === 'detail') return `<header class="pg-pageheader"><button class="pg-btn pg-btn-ghost">Back</button><h2>${esc(p.title)}</h2></header>`;
    if (p.variant === 'success') return `<header class="pg-pageheader pg-success"><span class="pg-tick">✓</span><div><h2>${esc(p.title)}</h2><p class="pg-sub">${esc(p.body || '')}</p></div></header>`;
    if (p.variant === 'profile') return `<header class="pg-pageheader pg-profile"><div class="pg-avatar pg-avatar-lg"></div><div><h2>${esc(p.name || p.title || 'Profile')}</h2><p class="pg-sub">Member since 2026</p></div></header>`;
    if (p.variant === 'chat') return `<header class="pg-pageheader pg-chatheader"><div class="pg-avatar"></div><h3>${esc(p.title)}</h3><span class="pg-badge">Online</span></header>`;
    if (p.variant === 'presence') return `<header class="pg-pageheader"><span class="pg-sub">Editing now</span><div class="pg-avatarrow">${times(3, () => '<span class="pg-avatar pg-avatar-sm"></span>')}</div></header>`;
    return `<header class="pg-pageheader"><div><h2>${esc(p.title)}</h2>${p.subtitle ? `<p class="pg-sub">${esc(p.subtitle)}</p>` : ''}</div>
      <div class="pg-btnrow">${(p.actions || []).map((a) => `<button class="pg-btn pg-btn-ghost">${esc(a)}</button>`).join('')}</div></header>`;
  },

  Toolbar: (p) => `<div class="pg-toolbar ${p.compact ? 'pg-compact' : ''}">${(p.actions || ['Filter']).map((a) => `<button class="pg-btn pg-btn-chip">${esc(a)}</button>`).join('')}</div>`,

  SearchBar: (p) => `<div class="pg-searchrow"><span class="pg-input">${esc(p.placeholder || 'Search')}</span><button class="pg-btn pg-btn-primary">Search</button></div>`,

  List: (p, ctx) => {
    const pick = ctx?.content?.pick ?? (() => '');
    const rows = p.rows || p.items || p.posts || 5;
    const row = (i) => {
      switch (p.variant) {
        case 'notifications':
          return `<div class="pg-row"><span class="pg-dot"></span><div class="pg-grow"><div class="pg-line"></div><div class="pg-line pg-short"></div></div><small class="pg-muted">${i + 1}h</small></div>`;
        case 'conversations':
          return `<div class="pg-row"><div class="pg-avatar"></div><div class="pg-grow"><strong>${esc(pick('person', i))}</strong><div class="pg-line pg-short"></div></div></div>`;
        case 'comments':
          return `<div class="pg-row"><div class="pg-avatar pg-avatar-sm"></div><div class="pg-grow"><div class="pg-line"></div></div></div>`;
        case 'agenda':
          return `<div class="pg-row"><span class="pg-time">${9 + i}:00</span><div class="pg-grow"><strong>${esc(pick('item', i))}</strong><div class="pg-line pg-short"></div></div></div>`;
        case 'queue':
          return `<div class="pg-row"><div class="pg-grow"><strong>${esc(pick('item', i))}</strong><div class="pg-line pg-short"></div></div><span class="pg-rowmeta">${esc(pick('status', i))}</span><button class="pg-btn pg-btn-chip">Open</button></div>`;
        case 'tasks':
          return `<div class="pg-row"><span class="pg-check"></span><div class="pg-grow"><div class="pg-line"></div></div><span class="pg-badge">Due</span></div>`;
        case 'progress':
          return `<div class="pg-row"><div class="pg-grow"><strong>${esc(pick('item', i))}</strong>` +
            `<div class="pg-bar"><span style="width:${30 + i * 20}%"></span></div></div>` +
            `<span class="pg-rowmeta">${esc(pick('status', i))}</span></div>`;
        case 'playlist':
          return `<div class="pg-row"><span class="pg-num">${i + 1}</span><div class="pg-grow"><div class="pg-line"></div></div><small class="pg-muted">04:${10 + i}</small></div>`;
        case 'posts':
          return `<article class="pg-card pg-post"><div class="pg-row"><div class="pg-avatar"></div><div class="pg-grow"><strong>Member ${i + 1}</strong><small class="pg-muted"> · 2h</small></div></div>${times(2, () => '<div class="pg-line"></div>')}<div class="pg-thumb"></div><div class="pg-btnrow"><button class="pg-btn pg-btn-chip">Like</button><button class="pg-btn pg-btn-chip">Comment</button></div></article>`;
        case 'activity':
          return `<div class="pg-row"><span class="pg-dot"></span><div class="pg-grow"><div class="pg-line"></div></div><small class="pg-muted">${i + 1}m</small></div>`;
        default:
          return `<div class="pg-row"><div class="pg-thumb pg-thumb-sm"></div><div class="pg-grow"><strong>${esc(p.itemLabel || 'Item')} ${i + 1}</strong><div class="pg-line pg-short"></div>${p.showRating ? '<small class="pg-muted">★ 4.8 · 120 reviews</small>' : ''}</div>${p.showMeta ? '<span class="pg-badge">Available</span>' : ''}</div>`;
      }
    };
    return `<section class="pg-block ${p.variant === 'sheet' ? 'pg-sheet' : ''}">${p.title ? `<h3>${esc(p.title)}</h3>` : ''}<div class="pg-list">${times(rows, row)}</div></section>`;
  },

  Table: (p) => {
    const columns = p.columns || ['Item', 'Status', 'Updated'];
    return `<section class="pg-block">${p.title ? `<h3>${esc(p.title)}</h3>` : ''}
      <table class="pg-table"><thead><tr>${columns.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead>
      <tbody>${times(p.rows || 6, (i) => `<tr>${columns.map((c, j) => `<td>${j === 0 ? `#${1000 + i}` : '<span class="pg-line"></span>'}</td>`).join('')}</tr>`)}</tbody></table></section>`;
  },

  Board: (p) => `<section class="pg-board">${(p.columns || ['To do', 'Doing', 'Done']).map((col) => `
      <div class="pg-boardcol"><h4>${esc(col)}</h4>${times(p.cardsPerColumn || 3, () => '<div class="pg-card pg-boardcard"><div class="pg-line"></div><div class="pg-line pg-short"></div></div>')}</div>`).join('')}</section>`,

  Calendar: (p) => {
    if (p.view === 'mini') return `<section class="pg-block"><h3>${label(p, 'Calendar')}</h3><div class="pg-cal pg-cal-mini">${times(28, (i) => `<span class="${i === 12 ? 'pg-cal-on' : ''}">${i + 1}</span>`)}</div></section>`;
    return `<section class="pg-block"><div class="pg-cal">${times(35, (i) => `<span class="${i % 9 === 3 ? 'pg-cal-on' : ''}">${i + 1}</span>`)}</div></section>`;
  },

  MapBlock: (p) => `<section class="pg-map ${p.compact ? 'pg-map-sm' : ''}"><div class="pg-mapgrid"></div>${times(p.pins || 4, (i) => `<span class="pg-pin" style="left:${15 + i * 17}%;top:${25 + ((i * 13) % 45)}%"></span>`)}${p.route ? '<span class="pg-route"></span>' : ''}</section>`,

  Timeline: (p) => {
    const steps = p.steps || ['Step 1', 'Step 2', 'Step 3'];
    const current = p.current ?? 0;
    if (p.variant === 'steps') {
      return `<div class="pg-steps">${steps.map((s, i) => `<span class="pg-stepitem ${i <= current ? 'pg-on' : ''}"><b>${i + 1}</b>${esc(s)}</span>`).join('')}</div>`;
    }
    return `<section class="pg-block"><div class="pg-timeline">${steps.map((s, i) => `<div class="pg-tlrow ${i <= current ? 'pg-on' : ''}"><span class="pg-tldot"></span><div><strong>${esc(s)}</strong>${p.expanded ? '<div class="pg-line pg-short"></div>' : ''}</div></div>`).join('')}</div></section>`;
  },

  Chart: (p) => {
    const bars = times(12, (i) => `<span style="height:${25 + ((i * 37) % 70)}%"></span>`);
    return `<section class="pg-block"><h3>${label(p, 'Chart')}</h3><div class="pg-chart pg-chart-${esc(p.kind || 'bar')}">${bars}</div></section>`;
  },

  StatCards: (p) => {
    if (p.variant === 'meter') {
      return `<section class="pg-block"><h3>${label(p, 'Usage')}</h3><div class="pg-card"><div class="pg-bar"><span style="width:62%"></span></div><small class="pg-muted">62% of your monthly limit</small></div></section>`;
    }
    if (p.variant === 'rating') {
      return `<section class="pg-block"><div class="pg-card pg-rating"><b>4.8</b><span>★★★★★</span><small class="pg-muted">Based on 128 reviews</small></div></section>`;
    }
    if (p.variant === 'badge') return `<span class="pg-badge pg-badge-solid">${label(p, 'Verified')}</span>`;
    if (p.variant === 'badges') return `<section class="pg-block"><h3>${label(p, 'Achievements')}</h3><div class="pg-strip">${times(4, () => '<span class="pg-medal"></span>')}</div></section>`;
    if (p.variant === 'progress') {
      return `<section class="pg-block"><h3>${label(p, 'Progress')}</h3>${times(3, (i) => `<div class="pg-row"><div class="pg-grow"><div class="pg-line pg-short"></div><div class="pg-bar"><span style="width:${35 + i * 25}%"></span></div></div></div>`)}</section>`;
    }
    return `<section class="pg-block">${p.title ? `<h3>${esc(p.title)}</h3>` : ''}<div class="pg-grid pg-grid-${Math.min(p.count || 4, 4)}">${times(p.count || 4, (i) => `<div class="pg-card pg-statcard"><small class="pg-muted">Metric ${i + 1}</small><b>${(i + 3) * 128}</b><small class="pg-up">+${4 + i}%</small></div>`)}</div></section>`;
  },

  Panel: (p) => {
    const title = p.title ? `<h4>${esc(p.title)}</h4>` : '';
    switch (p.variant) {
      case 'actions':
        return `<aside class="pg-card">${title}<div class="pg-btncol">${(p.actions || [p.primary || 'Primary action', 'Secondary action']).map((a, i) => `<button class="pg-btn ${i === 0 ? 'pg-btn-primary' : 'pg-btn-ghost'}">${esc(a)}</button>`).join('')}</div></aside>`;
      case 'action':
        return `<aside class="pg-card">${title}<div class="pg-line"></div><div class="pg-btncol"><button class="pg-btn pg-btn-primary">${esc(p.primary || 'Continue')}</button>${p.secondary ? `<button class="pg-btn pg-btn-ghost">${esc(p.secondary)}</button>` : ''}</div></aside>`;
      case 'summary':
        return `<aside class="pg-card">${title}${times(p.lines || 3, (i) => `<div class="pg-row pg-tight"><span class="pg-line pg-short"></span><span class="pg-muted">₹${(i + 1) * 250}</span></div>`)}<div class="pg-row pg-total"><strong>Total</strong><strong>₹1,000</strong></div></aside>`;
      case 'help':
        return `<aside class="pg-card pg-help">${title}<p class="pg-sub">${esc(p.body || 'Short guidance that explains what happens after this step.')}</p></aside>`;
      case 'insight':
        return `<aside class="pg-card pg-insight">${title}<div class="pg-line"></div><div class="pg-line pg-short"></div></aside>`;
      case 'filters':
        return `<aside class="pg-card">${title || '<h4>Filters</h4>'}${(p.groups || ['Category', 'Price', 'Rating']).map((g) => `<div class="pg-filtergroup"><small class="pg-muted">${esc(g)}</small>${times(3, () => '<div class="pg-row pg-tight"><span class="pg-check"></span><span class="pg-line pg-short"></span></div>')}</div>`).join('')}</aside>`;
      case 'nav':
        return `<aside class="pg-card pg-sectionnav">${(p.items || ['Section']).map((i, idx) => `<a class="${idx === 0 ? 'pg-on' : ''}">${esc(i)}</a>`).join('')}</aside>`;
      case 'settings':
        return `<section class="pg-card">${title}${(p.fields || ['Field']).map((f) => `<div class="pg-field"><label>${esc(f)}</label><span class="pg-input"></span></div>`).join('')}<button class="pg-btn pg-btn-primary">Save changes</button></section>`;
      case 'balance':
        return `<section class="pg-card pg-balance">${title || '<h4>Balance</h4>'}<b class="pg-amount">₹24,860</b><div class="pg-btnrow">${(p.actions || ['Add money', 'Withdraw']).map((a, i) => `<button class="pg-btn ${i === 0 ? 'pg-btn-primary' : 'pg-btn-ghost'}">${esc(a)}</button>`).join('')}</div></section>`;
      case 'next':
        return `<section class="pg-card pg-next">${title || '<h4>Up next</h4>'}<strong>Tomorrow, 10:30</strong><div class="pg-line pg-short"></div><div class="pg-btnrow"><button class="pg-btn pg-btn-chip">View</button><button class="pg-btn pg-btn-chip">Reschedule</button></div></section>`;
      case 'upload':
        return `<section class="pg-card pg-upload">${title || '<h4>Add files</h4>'}<span class="pg-sub">Drop files here or browse</span></section>`;
      case 'fields':
        return `<aside class="pg-card">${title}${times(4, () => '<div class="pg-field"><span class="pg-line pg-short"></span><span class="pg-input"></span></div>')}</aside>`;
      default:
        return `<aside class="pg-card">${title}<div class="pg-line"></div><div class="pg-line pg-short"></div></aside>`;
    }
  },

  FloatingButton: (p) => {
    if (p.variant === 'status') return `<span class="pg-badge pg-badge-warn">${esc(p.label)}</span>`;
    if (p.variant === 'icon') return `<button class="pg-btn pg-btn-chip">${esc(p.label)}</button>`;
    if (p.variant === 'inline') return `<button class="pg-btn pg-btn-primary">${esc(p.label)}</button>`;
    return `<button class="pg-fab">${esc(p.label)}</button>`;
  },

  Chat: (p) => {
    if (p.variant === 'input') return `<div class="pg-searchrow"><span class="pg-input">${esc(p.placeholder || 'Write a message')}</span><button class="pg-btn pg-btn-primary">Send</button></div>`;
    return `<section class="pg-chat">${times(p.messages || 5, (i) => `<div class="pg-bubble ${i % 2 ? 'pg-bubble-me' : ''}"><div class="pg-line"></div>${i % 3 === 0 ? '<div class="pg-line pg-short"></div>' : ''}</div>`)}</section>`;
  },

  Media: (p) => {
    if (p.variant === 'video') return `<section class="pg-video"><span class="pg-play">▶</span></section>`;
    return `<section class="pg-mediablock">${p.caption ? `<small class="pg-muted">${esc(p.caption)}</small>` : ''}</section>`;
  },

  Editor: (p) => {
    if (p.variant === 'read') return `<section class="pg-block">${p.title ? `<h3>${esc(p.title)}</h3>` : ''}${times(p.paragraphs || 2, () => `<div class="pg-para">${times(4, () => '<div class="pg-line"></div>')}<div class="pg-line pg-short"></div></div>`)}</section>`;
    if (p.variant === 'composer') return `<section class="pg-card"><span class="pg-input">${esc(p.placeholder || 'Share an update')}</span><div class="pg-btnrow"><button class="pg-btn pg-btn-chip">Photo</button><button class="pg-btn pg-btn-primary">Post</button></div></section>`;
    if (p.variant === 'input') return `<aside class="pg-card">${p.title ? `<h4>${esc(p.title)}</h4>` : ''}${(p.fields || ['input']).map((f) => `<div class="pg-field"><label>${esc(f)}</label><span class="pg-textarea"></span></div>`).join('')}<button class="pg-btn pg-btn-primary">Run</button></aside>`;
    if (p.variant === 'output') return `<section class="pg-card pg-output">${p.title ? `<h4>${esc(p.title)}</h4>` : ''}${times(p.blocks || 3, () => `<div class="pg-para">${times(3, () => '<div class="pg-line"></div>')}</div>`)}</section>`;
    return `<section class="pg-card pg-editorarea"><span class="pg-muted">${esc(p.placeholder || 'Start writing')}</span></section>`;
  },

  Form: (p) => `<section class="pg-card ${p.compact ? 'pg-compact' : ''}">
      ${(p.fields || ['field']).map((f) => `<div class="pg-field"><label>${esc(String(f).replace(/^\w/, (c) => c.toUpperCase()))}</label><span class="pg-input"></span></div>`).join('')}
      <button class="pg-btn pg-btn-primary">${esc(p.submitLabel || 'Submit')}</button></section>`,

  AuthCard: (p, ctx, children) => `<section class="pg-authcard">
      <span class="pg-brand">${esc(p.brand || ctx.spec.meta.productName)}</span>
      <h2>${esc(p.title)}</h2>
      ${children}
      ${p.footerLink ? `<a class="pg-authlink">${esc(p.footerLink)}</a>` : ''}
    </section>`,

  PaymentWidget: (p) => `<section class="pg-card"><h4>Payment</h4>
      <div class="pg-btnrow">${(p.methods || ['Card', 'UPI']).map((m, i) => `<button class="pg-btn ${i === 0 ? 'pg-btn-primary' : 'pg-btn-ghost'}">${esc(m)}</button>`).join('')}</div>
      ${times(2, () => '<div class="pg-field"><span class="pg-line pg-short"></span><span class="pg-input"></span></div>')}
      <button class="pg-btn pg-btn-primary">Pay now</button></section>`,

  Placeholder: (p) => `<section class="pg-placeholder"><code>${esc(p.label || 'Component')}</code></section>`
};

/* ----------------------------------------------------------------- render */

function renderNode(node, ctx) {
  const { primitive, variantProps } = resolveComponent(node.type);
  const props = { ...variantProps, ...(node.props || {}) };

  // Theme traits reach the hero as props rather than as CSS, because the hero
  // is the one primitive whose variants differ in content, not just in styling.
  // A screen's own props still win — if a rule asked for a search hero, the
  // theme does not get to overrule it.
  if (primitive === 'Hero' && !props.variant) props.heroMedia = ctx.traits?.heroMedia || 'none';

  const children = (node.children || []).map((child) => renderNode(child, ctx)).join('');
  const fn = P[primitive] || P.Placeholder;
  return fn(props, ctx, children);
}

function renderScreen(screen, ctx, device) {
  const order = device === 'mobile' ? screen.mobileOrder : screen.regionOrder;
  const regions = (order || Object.keys(screen.regions)).filter((region) => screen.regions[region]);
  const block = (region) => `<div class="pg-region pg-region-${region}">${screen.regions[region].map((node) => renderNode(node, ctx)).join('')}</div>`;
  // On desktop, `aside` sits beside `main` instead of stacking under it.
  const pairAside = device !== 'mobile' && regions.includes('main') && regions.includes('aside');
  const asideFirst = pairAside && regions.indexOf('aside') < regions.indexOf('main');
  const body = regions
    .filter((region) => !(pairAside && region === 'aside'))
    .map((region) =>
      pairAside && region === 'main'
        ? `<div class="pg-cols${asideFirst ? ' pg-cols-left' : ''}">${block('main')}${block('aside')}</div>`
        : block(region)
    )
    .join('');

  const chrome = screen.chrome;
  const sidebar =
    chrome === 'app' && device !== 'mobile'
      ? `<aside class="pg-sidebar">
          <span class="pg-brand">${esc(ctx.spec.meta.productName)}</span>
          ${(ctx.spec.navigation.primary || []).map((i) => `<a class="${i.id === screen.id ? 'pg-on' : ''}">${esc(i.label)}</a>`).join('')}
          ${(ctx.spec.navigation.sidebar || []).map((g) => `<small class="pg-navgroup">${esc(g.label)}</small>${g.items.map((i) => `<a class="${i.id === screen.id ? 'pg-on' : ''}">${esc(i.label)}</a>`).join('')}`).join('')}
        </aside>`
      : '';

  const tabs =
    chrome === 'app' && device === 'mobile'
      ? `<nav class="pg-tabbar">${(ctx.spec.navigation.mobile.items || []).map((i) => `<span class="${i.id === screen.id ? 'pg-on' : ''}">${esc(i.label)}</span>`).join('')}</nav>`
      : '';

  return `<div class="pg-screen pg-chrome-${chrome} ${sidebar ? 'pg-has-sidebar' : ''}">${sidebar}<div class="pg-canvas">${body}</div>${tabs}</div>`;
}


/**
 * @param {object} spec PrototypeSpec
 * @param {object} [options] { device: 'desktop' | 'mobile' }
 * @returns {string} a complete HTML document
 */
/**
 * The theme's custom properties, scoped to the preview frame so the explorer
 * chrome around it keeps its own colours. Works for either theme engine —
 * both resolve to an object of CSS variables, which is the entire contract.
 */
function themeBlock(theme, selector = '.pg-frame') {
  const body = Object.entries(theme.cssVariables || {})
    .map(([key, value]) => `  ${key}: ${value};`)
    .join('\n');
  return `${selector} {\n${body}\n}`;
}

/**
 * The trait attributes the stylesheet switches on. Emitting them as data
 * attributes rather than baking the decisions into class names is what lets the
 * app swap themes by rewriting six attributes instead of re-rendering.
 */
function traitAttrs(theme) {
  const t = theme.traits || {};
  return [
    ['data-mode', theme.mode],
    ['data-hero', t.hero],
    ['data-card', t.card],
    ['data-cta', t.cta],
    ['data-density', t.density],
    ['data-layout', t.layout],
    ['data-shell', t.shell]
  ]
    .filter(([, value]) => Boolean(value))
    .map(([key, value]) => `${key}="${esc(value)}"`)
    .join(' ');
}

export function renderPrototypeToHtml(spec, options = {}) {
  /* The content bank rides along on ctx, so any primitive that wants a
     plausible name, price or status has one without threading it through
     every call site. See src/renderers/sample.js. */
  const ctx = { spec, traits: spec.theme.traits || {}, content: contentFor(spec) };
  const themeCss = themeBlock(spec.theme);
  const device = options.device || spec.theme.device || spec.meta.device || 'desktop';
  const attrs = traitAttrs(spec.theme);
  const fontLink = spec.theme.fonts
    ? `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="${esc(spec.theme.fonts)}">`
    : '';

  const screensHtml = spec.screens
    .map(
      (screen, index) => `
      <section class="pg-screenwrap ${index === 0 ? '' : 'pg-hidden'}" id="screen-${screen.id}">
        <div class="pg-stagebar">
          <h2>${esc(screen.title)}</h2>
          <small>${esc(screen.route)} · ${esc(screen.shape)} · ${esc(screen.persona)}</small>
          <div class="pg-toggle">
            <button data-device="desktop" class="${device === 'desktop' ? 'pg-on' : ''}">Desktop</button>
            <button data-device="mobile" class="${device === 'mobile' ? 'pg-on' : ''}">Mobile</button>
          </div>
        </div>
        <div class="pg-frame ${device === 'mobile' ? 'pg-mobile' : ''}" ${attrs} data-desktop='${encodeURIComponent(renderScreen(screen, ctx, 'desktop'))}' data-mobile='${encodeURIComponent(renderScreen(screen, ctx, 'mobile'))}'>${renderScreen(screen, ctx, device)}</div>
        <div class="pg-meta"><strong>Why this screen:</strong> ${esc(screen.meta.goal)}<br><strong>Built from:</strong> <code>${esc((screen.meta.sources || []).join(', ') || 'template')}</code>${screen.meta.injections?.length ? `<br><strong>Injected:</strong> <code>${esc(screen.meta.injections.join(' | '))}</code>` : ''}</div>
      </section>`
    )
    .join('');

  const flowList = (spec.flows.flows || [])
    .map((flow) => `<div><strong>${esc(flow.label)}</strong> <small>(${esc(flow.persona)})</small><div class="pg-flow">${flow.steps.map((s) => `<span>${esc(s.label)}</span>`).join('<b>→</b>')}</div></div>`)
    .join('');

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(spec.meta.productName)} — generated prototype</title>
${fontLink}
<style>${CSS}
${themeCss}</style></head>
<body>
<div class="pg-shell">
  <nav class="pg-explorer">
    <h1>${esc(spec.meta.productName)}</h1>
    <p>${esc(spec.meta.templateLabel)} · ${esc(spec.screens.length)} screens · ${esc(spec.theme.label || spec.theme.id)}</p>
    <h2>Screens</h2>
    ${spec.screens.map((s, i) => `<a data-screen="${esc(s.id)}" class="${i === 0 ? 'pg-active' : ''}">${esc(s.title)}</a>`).join('')}
    <h2>User flows</h2>
    ${flowList || '<p>No flows generated.</p>'}
  </nav>
  <main class="pg-stage">${screensHtml}</main>
</div>
<script>
document.querySelectorAll('[data-screen]').forEach(function (link) {
  link.addEventListener('click', function () {
    document.querySelectorAll('[data-screen]').forEach(function (l) { l.classList.remove('pg-active'); });
    link.classList.add('pg-active');
    document.querySelectorAll('.pg-screenwrap').forEach(function (section) { section.classList.add('pg-hidden'); });
    document.getElementById('screen-' + link.dataset.screen).classList.remove('pg-hidden');
  });
});
document.querySelectorAll('[data-device]').forEach(function (button) {
  button.addEventListener('click', function () {
    var wrap = button.closest('.pg-screenwrap');
    var frame = wrap.querySelector('.pg-frame');
    var mode = button.dataset.device;
    wrap.querySelectorAll('[data-device]').forEach(function (b) { b.classList.toggle('pg-on', b === button); });
    frame.classList.toggle('pg-mobile', mode === 'mobile');
    frame.innerHTML = decodeURIComponent(frame.dataset[mode]);
  });
});
</script>
</body></html>`;
}
