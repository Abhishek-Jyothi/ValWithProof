import React from 'react';

/**
 * The 25 primitives every generated component name maps onto.
 * They are deliberately dumb: no data fetching, no state beyond local UI,
 * everything styled through the theme CSS variables in styles.js.
 */

const times = (n, fn) => Array.from({ length: Math.max(0, n || 0) }, (_, i) => fn(i));
const Line = ({ short }) => <div className={`pg-line${short ? ' pg-short' : ''}`} />;
const Btn = ({ children, variant = 'ghost' }) => <button type="button" className={`pg-btn pg-btn-${variant}`}>{children}</button>;

export const Nav = ({ brand, nav = {} }) => (
  <nav className="pg-nav">
    <span className="pg-brand">{brand}</span>
    <span className="pg-nav-links">{(nav.items || []).map((i) => <a key={i.id} href={`#${i.id}`}>{i.label}</a>)}</span>
    <span className="pg-nav-actions">{(nav.actions || []).map((a) => <Btn key={a.label} variant={a.variant === 'primary' ? 'primary' : 'ghost'}>{a.label}</Btn>)}</span>
  </nav>
);

export const Footer = ({ brand, nav = [] }) => (
  <footer className="pg-footer">
    <span>{brand}</span>
    <span>{nav.map((i) => <a key={i.id} href={`#${i.id}`}>{i.label}</a>)}</span>
  </footer>
);

export const Hero = ({ variant, title, subtitle, primaryCta, secondaryCta, placeholder, cta, left, right }) => {
  if (variant === 'search') {
    return (
      <section className="pg-hero pg-hero-search">
        <h1>{title}</h1>
        <div className="pg-searchrow"><span className="pg-input">{placeholder || 'Search'}</span><Btn variant="primary">{cta || 'Search'}</Btn></div>
      </section>
    );
  }
  if (variant === 'compare') {
    return (
      <section className="pg-hero">
        <h2>{title}</h2>
        <div className="pg-split2"><div className="pg-card pg-muted">{left || 'Before'}</div><div className="pg-card">{right || 'After'}</div></div>
      </section>
    );
  }
  if (variant === 'demo') {
    return (
      <section className="pg-hero">
        <h2>{title}</h2>
        <div className="pg-card"><span className="pg-input">Paste your input</span><Btn variant="primary">{cta || 'Run'}</Btn><Line /></div>
      </section>
    );
  }
  return (
    <section className="pg-hero">
      <h1>{title}</h1>
      {subtitle ? <p className="pg-sub">{subtitle}</p> : null}
      <div className="pg-btnrow">
        <Btn variant="primary">{primaryCta || 'Get started'}</Btn>
        {secondaryCta ? <Btn>{secondaryCta}</Btn> : null}
      </div>
    </section>
  );
};

export const CtaBanner = ({ title, cta, variant }) => (
  <section className={`pg-cta${variant === 'secondary' ? ' pg-cta-alt' : ''}`}>
    <h3>{title}</h3>
    <Btn variant="primary">{cta || 'Get started'}</Btn>
  </section>
);

export const PricingTable = ({ title = 'Pricing', plans = ['Free', 'Pro', 'Team'] }) => (
  <section className="pg-block">
    <h3>{title}</h3>
    <div className="pg-grid pg-grid-3">
      {plans.map((plan, i) => (
        <div key={plan} className={`pg-card pg-price${i === 1 ? ' pg-price-featured' : ''}`}>
          <strong>{plan}</strong>
          <span className="pg-amount">₹{i * 999}<small>/mo</small></span>
          {times(3, (j) => <Line key={j} />)}
          <Btn variant={i === 1 ? 'primary' : 'ghost'}>Choose {plan}</Btn>
        </div>
      ))}
    </div>
  </section>
);

export const ItemsBlock = ({ variant, title, items, steps }) => {
  const list = Array.isArray(items) ? items : null;
  const count = list ? list.length : typeof items === 'number' ? items : steps || 3;
  if (variant === 'accordion') {
    return <section className="pg-block"><h3>{title || 'FAQ'}</h3>{times(count, (i) => <div key={i} className="pg-row pg-faq"><span>Question {i + 1}</span><span className="pg-chev">+</span></div>)}</section>;
  }
  if (variant === 'strip' || variant === 'logos') {
    return <section className="pg-strip">{times(count, (i) => <span key={i} className="pg-chip">{list ? list[i] : variant === 'logos' ? 'Logo' : `Point ${i + 1}`}</span>)}</section>;
  }
  if (variant === 'stats') {
    return <section className="pg-strip pg-stats">{times(count, (i) => <span key={i} className="pg-stat"><b>1,{i}42</b><small>{list ? list[i] : 'Metric'}</small></span>)}</section>;
  }
  if (variant === 'quotes') {
    return <section className="pg-block"><h3>{title}</h3><div className="pg-grid pg-grid-3">{times(count, (i) => <div key={i} className="pg-card"><div className="pg-avatar" /><Line /><Line short /></div>)}</div></section>;
  }
  if (variant === 'offers') {
    return <section className="pg-block"><h3>{title || 'Offers'}</h3><div className="pg-grid pg-grid-3">{times(count, (i) => <div key={i} className="pg-card"><strong>SAVE{i + 1}0</strong><Line /></div>)}</div></section>;
  }
  if (variant === 'steps') {
    return <section className="pg-block"><h3>{title}</h3><div className="pg-grid pg-grid-3">{times(count, (i) => <div key={i} className="pg-card"><span className="pg-step">{i + 1}</span><Line /><Line short /></div>)}</div></section>;
  }
  return <section className="pg-block">{title ? <h3>{title}</h3> : null}<div className="pg-grid pg-grid-3">{times(count, (i) => <div key={i} className="pg-card"><div className="pg-icon" /><Line /><Line short /></div>)}</div></section>;
};

export const CardGrid = ({ variant, title, cards, options, items, columns, itemLabel }) => {
  const count = cards || options || items || 6;
  const cls = variant === 'rail' ? 'pg-rail' : `pg-grid pg-grid-${columns || 3}`;
  const card = (i) => {
    if (variant === 'avatars') return <div key={i} className="pg-card pg-center"><div className="pg-avatar" /><Line short /></div>;
    if (variant === 'media') return <div key={i} className="pg-thumb" />;
    if (variant === 'choice') return <div key={i} className="pg-card pg-choice"><div className="pg-icon" /><strong>Option {i + 1}</strong></div>;
    return <div key={i} className="pg-card"><div className="pg-thumb" /><strong>{itemLabel || 'Item'} {i + 1}</strong><Line short /></div>;
  };
  return <section className="pg-block">{title ? <h3>{title}</h3> : null}<div className={cls}>{times(count, card)}</div></section>;
};

export const Header = ({ variant, title, subtitle, body, name, actions = [] }) => {
  if (variant === 'detail') return <header className="pg-pageheader"><Btn>Back</Btn><h2>{title}</h2></header>;
  if (variant === 'success') return <header className="pg-pageheader pg-success"><span className="pg-tick">✓</span><div><h2>{title}</h2><p className="pg-sub">{body}</p></div></header>;
  if (variant === 'profile') return <header className="pg-pageheader pg-profile"><div className="pg-avatar pg-avatar-lg" /><div><h2>{name || title}</h2><p className="pg-sub">Member since 2026</p></div></header>;
  if (variant === 'chat') return <header className="pg-pageheader pg-chatheader"><div className="pg-avatar" /><h3>{title}</h3><span className="pg-badge">Online</span></header>;
  if (variant === 'presence') return <header className="pg-pageheader"><span className="pg-sub">Editing now</span><div className="pg-avatarrow">{times(3, (i) => <span key={i} className="pg-avatar pg-avatar-sm" />)}</div></header>;
  return (
    <header className="pg-pageheader">
      <div><h2>{title}</h2>{subtitle ? <p className="pg-sub">{subtitle}</p> : null}</div>
      <div className="pg-btnrow">{actions.map((a) => <Btn key={a}>{a}</Btn>)}</div>
    </header>
  );
};

export const Toolbar = ({ actions = ['Filter'], compact }) => (
  <div className={`pg-toolbar${compact ? ' pg-compact' : ''}`}>{actions.map((a) => <Btn key={a} variant="chip">{a}</Btn>)}</div>
);

export const SearchBar = ({ placeholder = 'Search' }) => (
  <div className="pg-searchrow"><span className="pg-input">{placeholder}</span><Btn variant="primary">Search</Btn></div>
);

export const List = ({ variant, title, rows, items, posts, itemLabel, showMeta, showRating }) => {
  const count = rows || items || posts || 5;
  const row = (i) => {
    switch (variant) {
      case 'notifications':
        return <div key={i} className="pg-row"><span className="pg-dot" /><div className="pg-grow"><Line /><Line short /></div><small className="pg-muted">{i + 1}h</small></div>;
      case 'conversations':
        return <div key={i} className="pg-row"><div className="pg-avatar" /><div className="pg-grow"><strong>Conversation {i + 1}</strong><Line short /></div></div>;
      case 'comments':
        return <div key={i} className="pg-row"><div className="pg-avatar pg-avatar-sm" /><div className="pg-grow"><Line /></div></div>;
      case 'agenda':
        return <div key={i} className="pg-row"><span className="pg-time">{9 + i}:00</span><div className="pg-grow"><strong>Slot {i + 1}</strong><Line short /></div></div>;
      case 'queue':
        return <div key={i} className="pg-row"><div className="pg-grow"><strong>Request {i + 1}</strong><Line short /></div><Btn variant="chip">Open</Btn></div>;
      case 'tasks':
        return <div key={i} className="pg-row"><span className="pg-check" /><div className="pg-grow"><Line /></div><span className="pg-badge">Due</span></div>;
      case 'progress':
        return <div key={i} className="pg-row"><div className="pg-grow"><strong>Item {i + 1}</strong><div className="pg-bar"><span style={{ width: `${30 + i * 20}%` }} /></div></div></div>;
      case 'playlist':
        return <div key={i} className="pg-row"><span className="pg-num">{i + 1}</span><div className="pg-grow"><Line /></div><small className="pg-muted">04:{10 + i}</small></div>;
      case 'posts':
        return (
          <article key={i} className="pg-card pg-post">
            <div className="pg-row"><div className="pg-avatar" /><div className="pg-grow"><strong>Member {i + 1}</strong></div></div>
            <Line /><Line short /><div className="pg-thumb" />
            <div className="pg-btnrow"><Btn variant="chip">Like</Btn><Btn variant="chip">Comment</Btn></div>
          </article>
        );
      case 'activity':
        return <div key={i} className="pg-row"><span className="pg-dot" /><div className="pg-grow"><Line /></div><small className="pg-muted">{i + 1}m</small></div>;
      default:
        return (
          <div key={i} className="pg-row">
            <div className="pg-thumb pg-thumb-sm" />
            <div className="pg-grow">
              <strong>{itemLabel || 'Item'} {i + 1}</strong>
              <Line short />
              {showRating ? <small className="pg-muted">★ 4.8 · 120 reviews</small> : null}
            </div>
            {showMeta ? <span className="pg-badge">Available</span> : null}
          </div>
        );
    }
  };
  return <section className={`pg-block${variant === 'sheet' ? ' pg-sheet' : ''}`}>{title ? <h3>{title}</h3> : null}<div className="pg-list">{times(count, row)}</div></section>;
};

export const Table = ({ title, columns = ['Item', 'Status', 'Updated'], rows = 6 }) => (
  <section className="pg-block">
    {title ? <h3>{title}</h3> : null}
    <table className="pg-table">
      <thead><tr>{columns.map((c) => <th key={c}>{c}</th>)}</tr></thead>
      <tbody>{times(rows, (i) => <tr key={i}>{columns.map((c, j) => <td key={c}>{j === 0 ? `#${1000 + i}` : <span className="pg-line" />}</td>)}</tr>)}</tbody>
    </table>
  </section>
);

export const Board = ({ columns = ['To do', 'Doing', 'Done'], cardsPerColumn = 3 }) => (
  <section className="pg-board">
    {columns.map((col) => (
      <div key={col} className="pg-boardcol">
        <h4>{col}</h4>
        {times(cardsPerColumn, (i) => <div key={i} className="pg-card pg-boardcard"><Line /><Line short /></div>)}
      </div>
    ))}
  </section>
);

export const Calendar = ({ view, title }) => (
  <section className="pg-block">
    {title ? <h3>{title}</h3> : null}
    <div className={`pg-cal${view === 'mini' ? ' pg-cal-mini' : ''}`}>
      {times(view === 'mini' ? 28 : 35, (i) => <span key={i} className={i % 9 === 3 ? 'pg-cal-on' : ''}>{i + 1}</span>)}
    </div>
  </section>
);

export const MapBlock = ({ pins = 4, route, compact }) => (
  <section className={`pg-map${compact ? ' pg-map-sm' : ''}`}>
    <div className="pg-mapgrid" />
    {times(pins, (i) => <span key={i} className="pg-pin" style={{ left: `${15 + i * 17}%`, top: `${25 + ((i * 13) % 45)}%` }} />)}
    {route ? <span className="pg-route" /> : null}
  </section>
);

export const Timeline = ({ variant, steps = ['Step 1', 'Step 2', 'Step 3'], current = 0, expanded }) => {
  if (variant === 'steps') {
    return <div className="pg-steps">{steps.map((s, i) => <span key={s} className={`pg-stepitem${i <= current ? ' pg-on' : ''}`}><b>{i + 1}</b>{s}</span>)}</div>;
  }
  return (
    <section className="pg-block">
      <div className="pg-timeline">
        {steps.map((s, i) => (
          <div key={s} className={`pg-tlrow${i <= current ? ' pg-on' : ''}`}>
            <span className="pg-tldot" />
            <div><strong>{s}</strong>{expanded ? <Line short /> : null}</div>
          </div>
        ))}
      </div>
    </section>
  );
};

export const Chart = ({ title = 'Chart', kind = 'bar' }) => (
  <section className="pg-block">
    <h3>{title}</h3>
    <div className={`pg-chart pg-chart-${kind}`}>{times(12, (i) => <span key={i} style={{ height: `${25 + ((i * 37) % 70)}%` }} />)}</div>
  </section>
);

export const StatCards = ({ variant, title, count = 4 }) => {
  if (variant === 'meter') return <section className="pg-block"><h3>{title || 'Usage'}</h3><div className="pg-card"><div className="pg-bar"><span style={{ width: '62%' }} /></div><small className="pg-muted">62% of your monthly limit</small></div></section>;
  if (variant === 'rating') return <section className="pg-block"><div className="pg-card pg-rating"><b>4.8</b><span>★★★★★</span><small className="pg-muted">Based on 128 reviews</small></div></section>;
  if (variant === 'badge') return <span className="pg-badge pg-badge-solid">{title || 'Verified'}</span>;
  if (variant === 'badges') return <section className="pg-block"><h3>{title}</h3><div className="pg-strip">{times(4, (i) => <span key={i} className="pg-medal" />)}</div></section>;
  if (variant === 'progress') {
    return <section className="pg-block"><h3>{title || 'Progress'}</h3>{times(3, (i) => <div key={i} className="pg-row"><div className="pg-grow"><Line short /><div className="pg-bar"><span style={{ width: `${35 + i * 25}%` }} /></div></div></div>)}</section>;
  }
  return (
    <section className="pg-block">
      {title ? <h3>{title}</h3> : null}
      <div className={`pg-grid pg-grid-${Math.min(count, 4)}`}>
        {times(count, (i) => <div key={i} className="pg-card pg-statcard"><small className="pg-muted">Metric {i + 1}</small><b>{(i + 3) * 128}</b><small className="pg-up">+{4 + i}%</small></div>)}
      </div>
    </section>
  );
};

export const Panel = ({ variant, title, primary, secondary, actions, groups, items, fields, lines = 3, body }) => {
  const heading = title ? <h4>{title}</h4> : null;
  switch (variant) {
    case 'actions':
      return <aside className="pg-card">{heading}<div className="pg-btncol">{(actions || [primary || 'Primary action', 'Secondary action']).map((a, i) => <Btn key={a} variant={i === 0 ? 'primary' : 'ghost'}>{a}</Btn>)}</div></aside>;
    case 'action':
      return <aside className="pg-card">{heading}<Line /><div className="pg-btncol"><Btn variant="primary">{primary || 'Continue'}</Btn>{secondary ? <Btn>{secondary}</Btn> : null}</div></aside>;
    case 'summary':
      return <aside className="pg-card">{heading}{times(lines, (i) => <div key={i} className="pg-row pg-tight"><span className="pg-line pg-short" /><span className="pg-muted">₹{(i + 1) * 250}</span></div>)}<div className="pg-row pg-total"><strong>Total</strong><strong>₹1,000</strong></div></aside>;
    case 'help':
      return <aside className="pg-card pg-help">{heading}<p className="pg-sub">{body || 'Short guidance that explains what happens after this step.'}</p></aside>;
    case 'insight':
      return <aside className="pg-card pg-insight">{heading}<Line /><Line short /></aside>;
    case 'filters':
      return <aside className="pg-card">{heading || <h4>Filters</h4>}{(groups || ['Category', 'Price', 'Rating']).map((g) => <div key={g} className="pg-filtergroup"><small className="pg-muted">{g}</small>{times(3, (i) => <div key={i} className="pg-row pg-tight"><span className="pg-check" /><span className="pg-line pg-short" /></div>)}</div>)}</aside>;
    case 'nav':
      return <aside className="pg-card pg-sectionnav">{(items || ['Section']).map((i, idx) => <a key={i} className={idx === 0 ? 'pg-on' : ''}>{i}</a>)}</aside>;
    case 'settings':
      return <section className="pg-card">{heading}{(fields || ['Field']).map((f) => <div key={f} className="pg-field"><label>{f}</label><span className="pg-input" /></div>)}<Btn variant="primary">Save changes</Btn></section>;
    case 'balance':
      return <section className="pg-card pg-balance">{heading || <h4>Balance</h4>}<b className="pg-amount">₹24,860</b><div className="pg-btnrow">{(actions || ['Add money', 'Withdraw']).map((a, i) => <Btn key={a} variant={i === 0 ? 'primary' : 'ghost'}>{a}</Btn>)}</div></section>;
    case 'next':
      return <section className="pg-card pg-next">{heading || <h4>Up next</h4>}<strong>Tomorrow, 10:30</strong><Line short /><div className="pg-btnrow"><Btn variant="chip">View</Btn><Btn variant="chip">Reschedule</Btn></div></section>;
    case 'upload':
      return <section className="pg-card pg-upload">{heading || <h4>Add files</h4>}<span className="pg-sub">Drop files here or browse</span></section>;
    case 'fields':
      return <aside className="pg-card">{heading}{times(4, (i) => <div key={i} className="pg-field"><span className="pg-line pg-short" /><span className="pg-input" /></div>)}</aside>;
    default:
      return <aside className="pg-card">{heading}<Line /><Line short /></aside>;
  }
};

export const FloatingButton = ({ variant, label }) => {
  if (variant === 'status') return <span className="pg-badge pg-badge-warn">{label}</span>;
  if (variant === 'icon') return <Btn variant="chip">{label}</Btn>;
  if (variant === 'inline') return <Btn variant="primary">{label}</Btn>;
  return <button type="button" className="pg-fab">{label}</button>;
};

export const Chat = ({ variant, messages = 5, placeholder }) => {
  if (variant === 'input') return <div className="pg-searchrow"><span className="pg-input">{placeholder || 'Write a message'}</span><Btn variant="primary">Send</Btn></div>;
  return <section className="pg-chat">{times(messages, (i) => <div key={i} className={`pg-bubble${i % 2 ? ' pg-bubble-me' : ''}`}><Line />{i % 3 === 0 ? <Line short /> : null}</div>)}</section>;
};

export const Media = ({ variant, caption }) => {
  if (variant === 'video') return <section className="pg-video"><span className="pg-play">▶</span></section>;
  return <section className="pg-mediablock">{caption ? <small className="pg-muted">{caption}</small> : null}</section>;
};

export const Editor = ({ variant, title, fields, paragraphs = 2, blocks = 3, placeholder }) => {
  if (variant === 'read') return <section className="pg-block">{title ? <h3>{title}</h3> : null}{times(paragraphs, (i) => <div key={i} className="pg-para">{times(4, (j) => <Line key={j} />)}<Line short /></div>)}</section>;
  if (variant === 'composer') return <section className="pg-card"><span className="pg-input">{placeholder || 'Share an update'}</span><div className="pg-btnrow"><Btn variant="chip">Photo</Btn><Btn variant="primary">Post</Btn></div></section>;
  if (variant === 'input') return <aside className="pg-card">{title ? <h4>{title}</h4> : null}{(fields || ['input']).map((f) => <div key={f} className="pg-field"><label>{f}</label><span className="pg-textarea" /></div>)}<Btn variant="primary">Run</Btn></aside>;
  if (variant === 'output') return <section className="pg-card pg-output">{title ? <h4>{title}</h4> : null}{times(blocks, (i) => <div key={i} className="pg-para">{times(3, (j) => <Line key={j} />)}</div>)}</section>;
  return <section className="pg-card pg-editorarea"><span className="pg-muted">{placeholder || 'Start writing'}</span></section>;
};

export const Form = ({ fields = ['field'], submitLabel = 'Submit', compact }) => (
  <section className={`pg-card${compact ? ' pg-compact' : ''}`}>
    {fields.map((f) => <div key={f} className="pg-field"><label>{String(f).replace(/^\w/, (c) => c.toUpperCase())}</label><span className="pg-input" /></div>)}
    <Btn variant="primary">{submitLabel}</Btn>
  </section>
);

export const AuthCard = ({ title, brand, footerLink, children }) => (
  <section className="pg-authcard">
    <span className="pg-brand">{brand}</span>
    <h2>{title}</h2>
    {children}
    {footerLink ? <a className="pg-authlink">{footerLink}</a> : null}
  </section>
);

export const PaymentWidget = ({ methods = ['Card', 'UPI'] }) => (
  <section className="pg-card">
    <h4>Payment</h4>
    <div className="pg-btnrow">{methods.map((m, i) => <Btn key={m} variant={i === 0 ? 'primary' : 'ghost'}>{m}</Btn>)}</div>
    {times(2, (i) => <div key={i} className="pg-field"><span className="pg-line pg-short" /><span className="pg-input" /></div>)}
    <Btn variant="primary">Pay now</Btn>
  </section>
);

export const Placeholder = ({ label }) => (
  <section className="pg-placeholder"><code>{label || 'Component'}</code></section>
);
