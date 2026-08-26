/**
 * The 25 primitives, defined once, in a form both the JSX targets and the Vue
 * target can emit.
 *
 * This file is the reason the exported project *looks like the preview* rather
 * than merely resembling it. The engine already renders every screen through an
 * alias table onto these 25 components (`src/renderers/aliases.js`), and the
 * HTML preview implements them against a fixed set of `pg-` class names. The
 * export ships the same class names and the same stylesheet, so a generated
 * `<Hero variant="search">` in React produces the markup the preview produced.
 *
 * Each entry carries:
 *   `props`    declarative prop list — types for TS, defaults for both
 *   `jsx`      the React/Next body
 *   `vue`      the Vue SFC template
 *   `helpers`  which generated helpers the body needs (`times`)
 *
 * Adding a 26th primitive is one entry here plus one alias line. Adding a
 * framework is one new emitter reading `props` and one new body key.
 */

const S = 'string';
const N = 'number';
const B = 'boolean';

export const PRIMITIVES = {
  /* ----------------------------------------------------------- chrome */

  Nav: {
    summary: 'Top navigation bar for public pages.',
    props: [
      { name: 'brand', type: S, def: 'APP_NAME' },
      { name: 'links', type: 'NavLink[]', def: 'NAV_LINKS' },
      { name: 'actions', type: 'NavAction[]', def: 'NAV_ACTIONS' }
    ],
    config: ['APP_NAME', 'NAV_LINKS', 'NAV_ACTIONS'],
    types: ['NavLink', 'NavAction'],
    jsx: `<nav className="pg-nav">
      <span className="pg-brand">{brand}</span>
      <span className="pg-nav-links">
        {links.map((link) => (
          <Link key={link.id} to={link.route}>{link.label}</Link>
        ))}
      </span>
      <span className="pg-nav-actions">
        {actions.map((action) => (
          <button key={action.label} type="button" className={\`pg-btn \${action.variant === 'primary' ? 'pg-btn-primary' : 'pg-btn-ghost'}\`}>
            {action.label}
          </button>
        ))}
      </span>
    </nav>`,
    jsxImports: ["import { Link } from 'react-router-dom';"],
    vue: `<nav class="pg-nav">
    <span class="pg-brand">{{ brand }}</span>
    <span class="pg-nav-links">
      <RouterLink v-for="link in links" :key="link.id" :to="link.route">{{ link.label }}</RouterLink>
    </span>
    <span class="pg-nav-actions">
      <button
        v-for="action in actions"
        :key="action.label"
        type="button"
        :class="['pg-btn', action.variant === 'primary' ? 'pg-btn-primary' : 'pg-btn-ghost']"
      >{{ action.label }}</button>
    </span>
  </nav>`,
    vueImports: ["import { RouterLink } from 'vue-router';"]
  },

  Footer: {
    summary: 'Site footer with brand and secondary links.',
    props: [
      { name: 'brand', type: S, def: 'APP_NAME' },
      { name: 'links', type: 'NavLink[]', def: 'FOOTER_LINKS' }
    ],
    config: ['APP_NAME', 'FOOTER_LINKS'],
    types: ['NavLink'],
    jsx: `<footer className="pg-footer">
      <span>{brand}</span>
      <span>
        {links.map((link) => (
          <Link key={link.id} to={link.route}>{link.label}</Link>
        ))}
      </span>
    </footer>`,
    jsxImports: ["import { Link } from 'react-router-dom';"],
    vue: `<footer class="pg-footer">
    <span>{{ brand }}</span>
    <span>
      <RouterLink v-for="link in links" :key="link.id" :to="link.route">{{ link.label }}</RouterLink>
    </span>
  </footer>`,
    vueImports: ["import { RouterLink } from 'vue-router';"]
  },

  Header: {
    summary: 'In-app page header. Six variants cover every screen shape.',
    props: [
      { name: 'title', type: S, def: "''" },
      { name: 'subtitle', type: S, optional: true },
      { name: 'body', type: S, optional: true },
      { name: 'name', type: S, optional: true },
      { name: 'variant', type: "'page' | 'detail' | 'success' | 'profile' | 'chat' | 'presence'", def: "'page'" },
      { name: 'actions', type: 'string[]', def: '[]' }
    ],
    helpers: ['times'],
    jsx: `if (variant === 'detail') {
    return (
      <header className="pg-pageheader">
        <button type="button" className="pg-btn pg-btn-ghost" onClick={() => window.history.back()}>Back</button>
        <h2>{title}</h2>
      </header>
    );
  }

  if (variant === 'success') {
    return (
      <header className="pg-pageheader pg-success">
        <span className="pg-tick">✓</span>
        <div>
          <h2>{title}</h2>
          {body ? <p className="pg-sub">{body}</p> : null}
        </div>
      </header>
    );
  }

  if (variant === 'profile') {
    return (
      <header className="pg-pageheader pg-profile">
        <div className="pg-avatar pg-avatar-lg" />
        <div>
          <h2>{name || title || 'Profile'}</h2>
          <p className="pg-sub">Member since 2026</p>
        </div>
      </header>
    );
  }

  if (variant === 'chat') {
    return (
      <header className="pg-pageheader pg-chatheader">
        <div className="pg-avatar" />
        <h3>{title}</h3>
        <span className="pg-badge">Online</span>
      </header>
    );
  }

  if (variant === 'presence') {
    return (
      <header className="pg-pageheader">
        <span className="pg-sub">Editing now</span>
        <div className="pg-avatarrow">
          {times(3, (i) => <span key={i} className="pg-avatar pg-avatar-sm" />)}
        </div>
      </header>
    );
  }

  return (
    <header className="pg-pageheader">
      <div>
        <h2>{title}</h2>
        {subtitle ? <p className="pg-sub">{subtitle}</p> : null}
      </div>
      <div className="pg-btnrow">
        {actions.map((action) => (
          <button key={action} type="button" className="pg-btn pg-btn-ghost">{action}</button>
        ))}
      </div>
    </header>
  );`,
    jsxRaw: true,
    vue: `<header v-if="variant === 'detail'" class="pg-pageheader">
    <button type="button" class="pg-btn pg-btn-ghost" @click="$router.back()">Back</button>
    <h2>{{ title }}</h2>
  </header>

  <header v-else-if="variant === 'success'" class="pg-pageheader pg-success">
    <span class="pg-tick">✓</span>
    <div>
      <h2>{{ title }}</h2>
      <p v-if="body" class="pg-sub">{{ body }}</p>
    </div>
  </header>

  <header v-else-if="variant === 'profile'" class="pg-pageheader pg-profile">
    <div class="pg-avatar pg-avatar-lg" />
    <div>
      <h2>{{ name || title || 'Profile' }}</h2>
      <p class="pg-sub">Member since 2026</p>
    </div>
  </header>

  <header v-else-if="variant === 'chat'" class="pg-pageheader pg-chatheader">
    <div class="pg-avatar" />
    <h3>{{ title }}</h3>
    <span class="pg-badge">Online</span>
  </header>

  <header v-else-if="variant === 'presence'" class="pg-pageheader">
    <span class="pg-sub">Editing now</span>
    <div class="pg-avatarrow">
      <span v-for="i in 3" :key="i" class="pg-avatar pg-avatar-sm" />
    </div>
  </header>

  <header v-else class="pg-pageheader">
    <div>
      <h2>{{ title }}</h2>
      <p v-if="subtitle" class="pg-sub">{{ subtitle }}</p>
    </div>
    <div class="pg-btnrow">
      <button v-for="action in actions" :key="action" type="button" class="pg-btn pg-btn-ghost">{{ action }}</button>
    </div>
  </header>`
  },

  Toolbar: {
    summary: 'Row of filter or action chips above a list.',
    props: [
      { name: 'actions', type: 'string[]', def: "['Filter']" },
      { name: 'compact', type: B, def: 'false' }
    ],
    jsx: `<div className={\`pg-toolbar \${compact ? 'pg-compact' : ''}\`}>
      {actions.map((action) => (
        <button key={action} type="button" className="pg-btn pg-btn-chip">{action}</button>
      ))}
    </div>`,
    vue: `<div :class="['pg-toolbar', compact ? 'pg-compact' : '']">
    <button v-for="action in actions" :key="action" type="button" class="pg-btn pg-btn-chip">{{ action }}</button>
  </div>`
  },

  SearchBar: {
    summary: 'Search input with a submit button.',
    props: [
      { name: 'placeholder', type: S, def: "'Search'" },
      { name: 'onSearch', type: '(term: string) => void', optional: true }
    ],
    state: true,
    jsx: `const [term, setTerm] = useState('');

  return (
    <form
      className="pg-searchrow"
      onSubmit={(event) => {
        event.preventDefault();
        onSearch?.(term);
      }}
    >
      <input
        className="pg-input"
        value={term}
        placeholder={placeholder}
        aria-label={placeholder}
        onChange={(event) => setTerm(event.target.value)}
      />
      <button type="submit" className="pg-btn pg-btn-primary">Search</button>
    </form>
  );`,
    jsxRaw: true,
    jsxImports: ["import { useState } from 'react';"],
    vue: `<form class="pg-searchrow" @submit.prevent="$emit('search', term)">
    <input v-model="term" class="pg-input" :placeholder="placeholder" :aria-label="placeholder" />
    <button type="submit" class="pg-btn pg-btn-primary">Search</button>
  </form>`,
    vueSetup: "const term = ref('');",
    vueImports: ["import { ref } from 'vue';"],
    vueEmits: ['search']
  },

  /* -------------------------------------------------------- marketing */

  Hero: {
    summary: 'Above-the-fold block. Four variants for four landing shapes.',
    props: [
      { name: 'title', type: S, def: "''" },
      { name: 'subtitle', type: S, optional: true },
      { name: 'variant', type: "'default' | 'search' | 'demo' | 'compare'", def: "'default'" },
      { name: 'placeholder', type: S, optional: true },
      { name: 'primaryCta', type: S, def: "'Get started'" },
      { name: 'secondaryCta', type: S, optional: true },
      { name: 'cta', type: S, optional: true },
      { name: 'left', type: S, optional: true },
      { name: 'right', type: S, optional: true },
      { name: 'heroMedia', type: "'none' | 'image' | 'illustration' | 'panel' | 'stats' | 'proof'", def: "'none'" }
    ],
    jsx: `if (variant === 'search') {
    return (
      <section className="pg-hero pg-hero-search">
        <h1>{title}</h1>
        <div className="pg-searchrow">
          <input className="pg-input" placeholder={placeholder || 'Search'} aria-label={placeholder || 'Search'} />
          <button type="button" className="pg-btn pg-btn-primary">{cta || 'Search'}</button>
        </div>
      </section>
    );
  }

  if (variant === 'compare') {
    return (
      <section className="pg-hero">
        <h2>{title}</h2>
        <div className="pg-split2">
          <div className="pg-card pg-muted">{left || 'Before'}</div>
          <div className="pg-card">{right || 'After'}</div>
        </div>
      </section>
    );
  }

  if (variant === 'demo') {
    return (
      <section className="pg-hero">
        <h2>{title}</h2>
        <div className="pg-card pg-demo">
          <input className="pg-input" placeholder="Paste your input" aria-label="Demo input" />
          <button type="button" className="pg-btn pg-btn-primary">{cta || 'Run'}</button>
          <div className="pg-skeleton" />
        </div>
      </section>
    );
  }

  // What sits under the headline is a theme decision, not a screen decision:
  // the active theme's hero trait supplies \`heroMedia\`. Kept identical to the
  // HTML preview so the exported project renders the same hero the founder saw.
  const stats = heroMedia === 'stats' ? (
    <div className="pg-hero-stats">
      <span><b>98%</b><small>Uptime</small></span>
      <span><b>12k</b><small>Active users</small></span>
      <span><b>4.8</b><small>Rating</small></span>
    </div>
  ) : null;

  const proof = heroMedia === 'proof' ? (
    <div className="pg-hero-proof">
      <span>Verified providers</span>
      <span>Data encrypted</span>
      <span>Cancel anytime</span>
    </div>
  ) : null;

  const media = heroMedia === 'image' || heroMedia === 'illustration' || heroMedia === 'panel'
    ? <div className="pg-hero-media" aria-hidden="true" />
    : null;

  return (
    <section className="pg-hero">
      <div className="pg-hero-copy">
        <h1>{title}</h1>
        {subtitle ? <p className="pg-sub">{subtitle}</p> : null}
        <div className="pg-btnrow">
          <button type="button" className="pg-btn pg-btn-primary">{primaryCta}</button>
          {secondaryCta ? <button type="button" className="pg-btn pg-btn-ghost">{secondaryCta}</button> : null}
        </div>
        {stats}
        {proof}
      </div>
      {media}
    </section>
  );`,
    jsxRaw: true,
    vue: `<section v-if="variant === 'search'" class="pg-hero pg-hero-search">
    <h1>{{ title }}</h1>
    <div class="pg-searchrow">
      <input class="pg-input" :placeholder="placeholder || 'Search'" :aria-label="placeholder || 'Search'" />
      <button type="button" class="pg-btn pg-btn-primary">{{ cta || 'Search' }}</button>
    </div>
  </section>

  <section v-else-if="variant === 'compare'" class="pg-hero">
    <h2>{{ title }}</h2>
    <div class="pg-split2">
      <div class="pg-card pg-muted">{{ left || 'Before' }}</div>
      <div class="pg-card">{{ right || 'After' }}</div>
    </div>
  </section>

  <section v-else-if="variant === 'demo'" class="pg-hero">
    <h2>{{ title }}</h2>
    <div class="pg-card pg-demo">
      <input class="pg-input" placeholder="Paste your input" aria-label="Demo input" />
      <button type="button" class="pg-btn pg-btn-primary">{{ cta || 'Run' }}</button>
      <div class="pg-skeleton" />
    </div>
  </section>

  <section v-else class="pg-hero">
    <h1>{{ title }}</h1>
    <p v-if="subtitle" class="pg-sub">{{ subtitle }}</p>
    <div class="pg-btnrow">
      <button type="button" class="pg-btn pg-btn-primary">{{ primaryCta }}</button>
      <button v-if="secondaryCta" type="button" class="pg-btn pg-btn-ghost">{{ secondaryCta }}</button>
    </div>
  </section>`
  },

  CtaBanner: {
    summary: 'Full-width call to action.',
    props: [
      { name: 'title', type: S, def: "''" },
      { name: 'cta', type: S, def: "'Get started'" },
      { name: 'variant', type: "'primary' | 'secondary'", def: "'primary'" }
    ],
    jsx: `<section className={\`pg-cta \${variant === 'secondary' ? 'pg-cta-alt' : ''}\`}>
      <h3>{title}</h3>
      <button type="button" className="pg-btn pg-btn-primary">{cta}</button>
    </section>`,
    vue: `<section :class="['pg-cta', variant === 'secondary' ? 'pg-cta-alt' : '']">
    <h3>{{ title }}</h3>
    <button type="button" class="pg-btn pg-btn-primary">{{ cta }}</button>
  </section>`
  },

  PricingTable: {
    summary: 'Plan comparison cards.',
    props: [
      { name: 'title', type: S, def: "'Pricing'" },
      { name: 'plans', type: 'string[]', def: "['Free', 'Pro', 'Team']" },
      { name: 'compact', type: B, def: 'false' }
    ],
    helpers: ['times', 'formatMoney'],
    jsx: `<section className="pg-block">
      <h3>{title}</h3>
      <div className="pg-grid pg-grid-3">
        {plans.map((plan, index) => (
          <div key={plan} className={\`pg-card pg-price \${index === 1 ? 'pg-price-featured' : ''}\`}>
            <strong>{plan}</strong>
            <span className="pg-amount">{formatMoney(index * 999)}<small>/mo</small></span>
            {compact ? null : times(3, (i) => <div key={i} className="pg-line" />)}
            <button type="button" className={\`pg-btn \${index === 1 ? 'pg-btn-primary' : 'pg-btn-ghost'}\`}>Choose {plan}</button>
          </div>
        ))}
      </div>
    </section>`,
    vue: `<section class="pg-block">
    <h3>{{ title }}</h3>
    <div class="pg-grid pg-grid-3">
      <div v-for="(plan, index) in plans" :key="plan" :class="['pg-card', 'pg-price', index === 1 ? 'pg-price-featured' : '']">
        <strong>{{ plan }}</strong>
        <span class="pg-amount">{{ formatMoney(index * 999) }}<small>/mo</small></span>
        <template v-if="!compact"><div v-for="i in 3" :key="i" class="pg-line" /></template>
        <button type="button" :class="['pg-btn', index === 1 ? 'pg-btn-primary' : 'pg-btn-ghost']">Choose {{ plan }}</button>
      </div>
    </div>
  </section>`
  },

  ItemsBlock: {
    summary: 'Repeating marketing block: value props, steps, FAQ, logos, stats.',
    props: [
      { name: 'title', type: S, optional: true },
      { name: 'variant', type: "'cards' | 'steps' | 'quotes' | 'accordion' | 'strip' | 'stats' | 'logos' | 'offers'", def: "'cards'" },
      { name: 'items', type: 'string[] | number', optional: true },
      { name: 'steps', type: N, optional: true }
    ],
    helpers: ['times'],
    jsx: `const list = Array.isArray(items) ? items : null;
  const count = list ? list.length : typeof items === 'number' ? items : 3;
  const cell = (i${TS(': number')}) => (list ? list[i] : '');

  if (variant === 'accordion') {
    return (
      <section className="pg-block">
        <h3>{title || 'FAQ'}</h3>
        {times(count, (i) => (
          <div key={i} className="pg-row pg-faq">
            <span>{cell(i) || \`Question \${i + 1}\`}</span>
            <span className="pg-chev">+</span>
          </div>
        ))}
      </section>
    );
  }

  if (variant === 'strip' || variant === 'logos') {
    return (
      <section className="pg-strip">
        {times(count, (i) => (
          <span key={i} className="pg-chip">{cell(i) || (variant === 'logos' ? 'Logo' : \`Point \${i + 1}\`)}</span>
        ))}
      </section>
    );
  }

  if (variant === 'stats') {
    return (
      <section className="pg-strip pg-stats">
        {times(count, (i) => (
          <span key={i} className="pg-stat"><b>{\`1,\${i}42\`}</b><small>{cell(i) || 'Metric'}</small></span>
        ))}
      </section>
    );
  }

  if (variant === 'quotes') {
    return (
      <section className="pg-block">
        <h3>{title || 'What people say'}</h3>
        <div className="pg-grid pg-grid-3">
          {times(count, (i) => (
            <div key={i} className="pg-card">
              <div className="pg-avatar" />
              {times(2, (j) => <div key={j} className="pg-line" />)}
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (variant === 'offers') {
    return (
      <section className="pg-block">
        <h3>{title || 'Offers'}</h3>
        <div className="pg-grid pg-grid-3">
          {times(count, (i) => (
            <div key={i} className="pg-card pg-offer"><strong>{\`SAVE\${i + 1}0\`}</strong><div className="pg-line" /></div>
          ))}
        </div>
      </section>
    );
  }

  if (variant === 'steps') {
    return (
      <section className="pg-block">
        <h3>{title || 'How it works'}</h3>
        <div className="pg-grid pg-grid-3">
          {times(steps || count, (i) => (
            <div key={i} className="pg-card">
              <span className="pg-step">{i + 1}</span>
              <div className="pg-line" />
              <div className="pg-line pg-short" />
            </div>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className="pg-block">
      {title ? <h3>{title}</h3> : null}
      <div className="pg-grid pg-grid-3">
        {times(count, (i) => (
          <div key={i} className="pg-card">
            <div className="pg-icon" />
            <div className="pg-line" />
            <div className="pg-line pg-short" />
          </div>
        ))}
      </div>
    </section>
  );`,
    jsxRaw: true,
    vue: `<section v-if="variant === 'accordion'" class="pg-block">
    <h3>{{ title || 'FAQ' }}</h3>
    <div v-for="i in count" :key="i" class="pg-row pg-faq">
      <span>{{ cell(i - 1) || \`Question \${i}\` }}</span>
      <span class="pg-chev">+</span>
    </div>
  </section>

  <section v-else-if="variant === 'strip' || variant === 'logos'" class="pg-strip">
    <span v-for="i in count" :key="i" class="pg-chip">{{ cell(i - 1) || (variant === 'logos' ? 'Logo' : \`Point \${i}\`) }}</span>
  </section>

  <section v-else-if="variant === 'stats'" class="pg-strip pg-stats">
    <span v-for="i in count" :key="i" class="pg-stat"><b>1,{{ i - 1 }}42</b><small>{{ cell(i - 1) || 'Metric' }}</small></span>
  </section>

  <section v-else-if="variant === 'quotes'" class="pg-block">
    <h3>{{ title || 'What people say' }}</h3>
    <div class="pg-grid pg-grid-3">
      <div v-for="i in count" :key="i" class="pg-card">
        <div class="pg-avatar" />
        <div v-for="j in 2" :key="j" class="pg-line" />
      </div>
    </div>
  </section>

  <section v-else-if="variant === 'offers'" class="pg-block">
    <h3>{{ title || 'Offers' }}</h3>
    <div class="pg-grid pg-grid-3">
      <div v-for="i in count" :key="i" class="pg-card pg-offer"><strong>SAVE{{ i }}0</strong><div class="pg-line" /></div>
    </div>
  </section>

  <section v-else-if="variant === 'steps'" class="pg-block">
    <h3>{{ title || 'How it works' }}</h3>
    <div class="pg-grid pg-grid-3">
      <div v-for="i in (steps || count)" :key="i" class="pg-card">
        <span class="pg-step">{{ i }}</span>
        <div class="pg-line" />
        <div class="pg-line pg-short" />
      </div>
    </div>
  </section>

  <section v-else class="pg-block">
    <h3 v-if="title">{{ title }}</h3>
    <div class="pg-grid pg-grid-3">
      <div v-for="i in count" :key="i" class="pg-card">
        <div class="pg-icon" />
        <div class="pg-line" />
        <div class="pg-line pg-short" />
      </div>
    </div>
  </section>`,
    vueSetup: `const list = computed(() => (Array.isArray(props.items) ? props.items : null));
const count = computed(() => (list.value ? list.value.length : typeof props.items === 'number' ? props.items : 3));
const cell = (i) => (list.value ? list.value[i] : '');`,
    vueImports: ["import { computed } from 'vue';"],
    vueNeedsProps: true
  },

  /* ------------------------------------------------------------- data */

  CardGrid: {
    summary: 'Grid or horizontal rail of cards.',
    props: [
      { name: 'title', type: S, optional: true },
      { name: 'variant', type: "'grid' | 'rail' | 'avatars' | 'media' | 'choice'", def: "'grid'" },
      { name: 'cards', type: N, optional: true },
      // `items` is what the screen generator emits for a count; the HTML
      // preview has always honoured it. Declared here so the export renders the
      // same number of cards the founder saw rather than silently defaulting.
      { name: 'items', type: N, optional: true },
      { name: 'columns', type: N, optional: true },
      { name: 'itemLabel', type: S, def: "'Item'" },
      { name: 'loading', type: B, def: 'false' },
      { name: 'empty', type: B, def: 'false' }
    ],
    helpers: ['times'],
    imports: ['EmptyState', 'LoadingBlock'],
    jsx: `const count = cards || items || 6;
  const cols = columns || (variant === 'rail' ? 4 : 3);
  const wrapper = variant === 'rail' ? 'pg-rail' : \`pg-grid pg-grid-\${cols}\`;

  if (loading) return <LoadingBlock title={title} rows={count} />;
  if (empty) return <EmptyState title={\`No \${itemLabel.toLowerCase()}s yet\`} body="They will show up here once there are some." />;

  return (
    <section className="pg-block">
      {title ? <h3>{title}</h3> : null}
      <div className={wrapper}>
        {times(count, (i) => {
          if (variant === 'avatars') {
            return <div key={i} className="pg-card pg-center"><div className="pg-avatar" /><div className="pg-line pg-short" /></div>;
          }
          if (variant === 'media') return <div key={i} className="pg-thumb" />;
          if (variant === 'choice') {
            return <div key={i} className="pg-card pg-choice"><div className="pg-icon" /><strong>Option {i + 1}</strong></div>;
          }
          return (
            <div key={i} className="pg-card">
              <div className="pg-thumb" />
              <strong>{itemLabel} {i + 1}</strong>
              <div className="pg-line pg-short" />
            </div>
          );
        })}
      </div>
    </section>
  );`,
    jsxRaw: true,
    vue: `<LoadingBlock v-if="loading" :title="title" :rows="count" />
  <EmptyState v-else-if="empty" :title="\`No \${itemLabel.toLowerCase()}s yet\`" body="They will show up here once there are some." />
  <section v-else class="pg-block">
    <h3 v-if="title">{{ title }}</h3>
    <div :class="wrapper">
      <template v-for="i in count" :key="i">
        <div v-if="variant === 'avatars'" class="pg-card pg-center"><div class="pg-avatar" /><div class="pg-line pg-short" /></div>
        <div v-else-if="variant === 'media'" class="pg-thumb" />
        <div v-else-if="variant === 'choice'" class="pg-card pg-choice"><div class="pg-icon" /><strong>Option {{ i }}</strong></div>
        <div v-else class="pg-card">
          <div class="pg-thumb" />
          <strong>{{ itemLabel }} {{ i }}</strong>
          <div class="pg-line pg-short" />
        </div>
      </template>
    </div>
  </section>`,
    vueSetup: `const count = computed(() => props.cards || 6);
const cols = computed(() => props.columns || (props.variant === 'rail' ? 4 : 3));
const wrapper = computed(() => (props.variant === 'rail' ? 'pg-rail' : \`pg-grid pg-grid-\${cols.value}\`));`,
    vueImports: ["import { computed } from 'vue';", "import EmptyState from './EmptyState.vue';", "import LoadingBlock from './LoadingBlock.vue';"],
    vueNeedsProps: true
  },

  List: {
    summary: 'Vertical list. Twelve variants cover feeds, queues, agendas and threads.',
    props: [
      { name: 'title', type: S, optional: true },
      { name: 'variant', type: S, def: "'default'" },
      // `rows` and `items` are two names the screen generator uses for the same
      // count. Neither carries a default, so the fallback below can tell "not
      // given" from "given as 5" — with a default on `rows`, an `items` of 8
      // would silently render 5.
      { name: 'rows', type: N, optional: true },
      { name: 'items', type: N, optional: true },
      { name: 'itemLabel', type: S, def: "'Item'" },
      { name: 'showRating', type: B, def: 'false' },
      { name: 'showMeta', type: B, def: 'false' },
      { name: 'loading', type: B, def: 'false' },
      { name: 'empty', type: B, def: 'false' }
    ],
    helpers: ['times'],
    imports: ['EmptyState', 'LoadingBlock'],
    jsx: `const count = rows || items || 5;
  if (loading) return <LoadingBlock title={title} rows={count} />;
  if (empty) return <EmptyState title={\`Nothing here yet\`} body={\`New \${itemLabel.toLowerCase()}s will appear in this list.\`} />;

  const row = (i${TS(': number')}) => {
    switch (variant) {
      case 'notifications':
        return (
          <div key={i} className="pg-row">
            <span className="pg-dot" />
            <div className="pg-grow"><div className="pg-line" /><div className="pg-line pg-short" /></div>
            <small className="pg-muted">{i + 1}h</small>
          </div>
        );
      case 'conversations':
        return (
          <div key={i} className="pg-row">
            <div className="pg-avatar" />
            <div className="pg-grow"><strong>Conversation {i + 1}</strong><div className="pg-line pg-short" /></div>
          </div>
        );
      case 'comments':
        return (
          <div key={i} className="pg-row">
            <div className="pg-avatar pg-avatar-sm" />
            <div className="pg-grow"><div className="pg-line" /></div>
          </div>
        );
      case 'agenda':
        return (
          <div key={i} className="pg-row">
            <span className="pg-time">{9 + i}:00</span>
            <div className="pg-grow"><strong>Slot {i + 1}</strong><div className="pg-line pg-short" /></div>
          </div>
        );
      case 'queue':
        return (
          <div key={i} className="pg-row">
            <div className="pg-grow"><strong>Request {i + 1}</strong><div className="pg-line pg-short" /></div>
            <button type="button" className="pg-btn pg-btn-chip">Open</button>
          </div>
        );
      case 'tasks':
        return (
          <div key={i} className="pg-row">
            <span className="pg-check" />
            <div className="pg-grow"><div className="pg-line" /></div>
            <span className="pg-badge">Due</span>
          </div>
        );
      case 'progress':
        return (
          <div key={i} className="pg-row">
            <div className="pg-grow">
              <strong>Item {i + 1}</strong>
              <div className="pg-bar"><span style={{ width: \`\${30 + i * 20}%\` }} /></div>
            </div>
          </div>
        );
      case 'playlist':
        return (
          <div key={i} className="pg-row">
            <span className="pg-num">{i + 1}</span>
            <div className="pg-grow"><div className="pg-line" /></div>
            <small className="pg-muted">04:{10 + i}</small>
          </div>
        );
      case 'posts':
        return (
          <article key={i} className="pg-card pg-post">
            <div className="pg-row">
              <div className="pg-avatar" />
              <div className="pg-grow"><strong>Member {i + 1}</strong><small className="pg-muted"> · 2h</small></div>
            </div>
            {times(2, (j) => <div key={j} className="pg-line" />)}
            <div className="pg-thumb" />
            <div className="pg-btnrow">
              <button type="button" className="pg-btn pg-btn-chip">Like</button>
              <button type="button" className="pg-btn pg-btn-chip">Comment</button>
            </div>
          </article>
        );
      case 'activity':
        return (
          <div key={i} className="pg-row">
            <span className="pg-dot" />
            <div className="pg-grow"><div className="pg-line" /></div>
            <small className="pg-muted">{i + 1}m</small>
          </div>
        );
      default:
        return (
          <div key={i} className="pg-row">
            <div className="pg-thumb pg-thumb-sm" />
            <div className="pg-grow">
              <strong>{itemLabel} {i + 1}</strong>
              <div className="pg-line pg-short" />
              {showRating ? <small className="pg-muted">★ 4.8 · 120 reviews</small> : null}
            </div>
            {showMeta ? <span className="pg-badge">Available</span> : null}
          </div>
        );
    }
  };

  return (
    <section className={\`pg-block \${variant === 'sheet' ? 'pg-sheet' : ''}\`}>
      {title ? <h3>{title}</h3> : null}
      <div className="pg-list">{times(count, row)}</div>
    </section>
  );`,
    jsxRaw: true,
    vue: `<LoadingBlock v-if="loading" :title="title" :rows="rows || items || 5" />
  <EmptyState v-else-if="empty" title="Nothing here yet" :body="\`New \${itemLabel.toLowerCase()}s will appear in this list.\`" />
  <section v-else :class="['pg-block', variant === 'sheet' ? 'pg-sheet' : '']">
    <h3 v-if="title">{{ title }}</h3>
    <div class="pg-list">
      <template v-for="i in (rows || items || 5)" :key="i">
        <div v-if="variant === 'notifications'" class="pg-row">
          <span class="pg-dot" />
          <div class="pg-grow"><div class="pg-line" /><div class="pg-line pg-short" /></div>
          <small class="pg-muted">{{ i }}h</small>
        </div>
        <div v-else-if="variant === 'conversations'" class="pg-row">
          <div class="pg-avatar" />
          <div class="pg-grow"><strong>Conversation {{ i }}</strong><div class="pg-line pg-short" /></div>
        </div>
        <div v-else-if="variant === 'comments'" class="pg-row">
          <div class="pg-avatar pg-avatar-sm" />
          <div class="pg-grow"><div class="pg-line" /></div>
        </div>
        <div v-else-if="variant === 'agenda'" class="pg-row">
          <span class="pg-time">{{ 8 + i }}:00</span>
          <div class="pg-grow"><strong>Slot {{ i }}</strong><div class="pg-line pg-short" /></div>
        </div>
        <div v-else-if="variant === 'queue'" class="pg-row">
          <div class="pg-grow"><strong>Request {{ i }}</strong><div class="pg-line pg-short" /></div>
          <button type="button" class="pg-btn pg-btn-chip">Open</button>
        </div>
        <div v-else-if="variant === 'tasks'" class="pg-row">
          <span class="pg-check" />
          <div class="pg-grow"><div class="pg-line" /></div>
          <span class="pg-badge">Due</span>
        </div>
        <div v-else-if="variant === 'progress'" class="pg-row">
          <div class="pg-grow">
            <strong>Item {{ i }}</strong>
            <div class="pg-bar"><span :style="{ width: \`\${10 + i * 20}%\` }" /></div>
          </div>
        </div>
        <div v-else-if="variant === 'playlist'" class="pg-row">
          <span class="pg-num">{{ i }}</span>
          <div class="pg-grow"><div class="pg-line" /></div>
          <small class="pg-muted">04:{{ 9 + i }}</small>
        </div>
        <article v-else-if="variant === 'posts'" class="pg-card pg-post">
          <div class="pg-row">
            <div class="pg-avatar" />
            <div class="pg-grow"><strong>Member {{ i }}</strong><small class="pg-muted"> · 2h</small></div>
          </div>
          <div v-for="j in 2" :key="j" class="pg-line" />
          <div class="pg-thumb" />
          <div class="pg-btnrow">
            <button type="button" class="pg-btn pg-btn-chip">Like</button>
            <button type="button" class="pg-btn pg-btn-chip">Comment</button>
          </div>
        </article>
        <div v-else-if="variant === 'activity'" class="pg-row">
          <span class="pg-dot" />
          <div class="pg-grow"><div class="pg-line" /></div>
          <small class="pg-muted">{{ i }}m</small>
        </div>
        <div v-else class="pg-row">
          <div class="pg-thumb pg-thumb-sm" />
          <div class="pg-grow">
            <strong>{{ itemLabel }} {{ i }}</strong>
            <div class="pg-line pg-short" />
            <small v-if="showRating" class="pg-muted">★ 4.8 · 120 reviews</small>
          </div>
          <span v-if="showMeta" class="pg-badge">Available</span>
        </div>
      </template>
    </div>
  </section>`,
    vueImports: ["import EmptyState from './EmptyState.vue';", "import LoadingBlock from './LoadingBlock.vue';"]
  },

  Table: {
    summary: 'Data table with a header row.',
    props: [
      { name: 'title', type: S, optional: true },
      { name: 'columns', type: 'string[]', def: "['Item', 'Status', 'Updated']" },
      { name: 'rows', type: N, def: '6' },
      { name: 'loading', type: B, def: 'false' },
      { name: 'empty', type: B, def: 'false' }
    ],
    helpers: ['times'],
    imports: ['EmptyState', 'LoadingBlock'],
    jsx: `if (loading) return <LoadingBlock title={title} rows={rows} />;
  if (empty) return <EmptyState title="No records" body="Nothing matches the current filters." />;

  return (
    <section className="pg-block">
      {title ? <h3>{title}</h3> : null}
      <table className="pg-table">
        <thead>
          <tr>{columns.map((column) => <th key={column} scope="col">{column}</th>)}</tr>
        </thead>
        <tbody>
          {times(rows, (i) => (
            <tr key={i}>
              {columns.map((column, j) => (
                <td key={column}>{j === 0 ? \`#\${1000 + i}\` : <span className="pg-line" />}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );`,
    jsxRaw: true,
    vue: `<LoadingBlock v-if="loading" :title="title" :rows="rows" />
  <EmptyState v-else-if="empty" title="No records" body="Nothing matches the current filters." />
  <section v-else class="pg-block">
    <h3 v-if="title">{{ title }}</h3>
    <table class="pg-table">
      <thead><tr><th v-for="column in columns" :key="column" scope="col">{{ column }}</th></tr></thead>
      <tbody>
        <tr v-for="i in rows" :key="i">
          <td v-for="(column, j) in columns" :key="column">
            <template v-if="j === 0">#{{ 999 + i }}</template>
            <span v-else class="pg-line" />
          </td>
        </tr>
      </tbody>
    </table>
  </section>`,
    vueImports: ["import EmptyState from './EmptyState.vue';", "import LoadingBlock from './LoadingBlock.vue';"]
  },

  Board: {
    summary: 'Kanban columns.',
    props: [
      { name: 'columns', type: 'string[]', def: "['To do', 'Doing', 'Done']" },
      { name: 'cardsPerColumn', type: N, def: '3' }
    ],
    helpers: ['times'],
    jsx: `<section className="pg-board">
      {columns.map((column) => (
        <div key={column} className="pg-boardcol">
          <h4>{column}</h4>
          {times(cardsPerColumn, (i) => (
            <div key={i} className="pg-card pg-boardcard"><div className="pg-line" /><div className="pg-line pg-short" /></div>
          ))}
        </div>
      ))}
    </section>`,
    vue: `<section class="pg-board">
    <div v-for="column in columns" :key="column" class="pg-boardcol">
      <h4>{{ column }}</h4>
      <div v-for="i in cardsPerColumn" :key="i" class="pg-card pg-boardcard"><div class="pg-line" /><div class="pg-line pg-short" /></div>
    </div>
  </section>`
  },

  Calendar: {
    summary: 'Month grid, full or mini.',
    props: [
      { name: 'title', type: S, def: "'Calendar'" },
      { name: 'view', type: "'month' | 'mini'", def: "'month'" }
    ],
    helpers: ['times'],
    jsx: `if (view === 'mini') {
    return (
      <section className="pg-block">
        <h3>{title}</h3>
        <div className="pg-cal pg-cal-mini">
          {times(28, (i) => <span key={i} className={i === 12 ? 'pg-cal-on' : undefined}>{i + 1}</span>)}
        </div>
      </section>
    );
  }

  return (
    <section className="pg-block">
      <div className="pg-cal">
        {times(35, (i) => <span key={i} className={i % 9 === 3 ? 'pg-cal-on' : undefined}>{i + 1}</span>)}
      </div>
    </section>
  );`,
    jsxRaw: true,
    vue: `<section v-if="view === 'mini'" class="pg-block">
    <h3>{{ title }}</h3>
    <div class="pg-cal pg-cal-mini">
      <span v-for="i in 28" :key="i" :class="i === 13 ? 'pg-cal-on' : undefined">{{ i }}</span>
    </div>
  </section>
  <section v-else class="pg-block">
    <div class="pg-cal">
      <span v-for="i in 35" :key="i" :class="(i - 1) % 9 === 3 ? 'pg-cal-on' : undefined">{{ i }}</span>
    </div>
  </section>`
  },

  Timeline: {
    summary: 'Ordered steps, vertical or as a step indicator.',
    props: [
      { name: 'steps', type: 'string[]', def: "['Step 1', 'Step 2', 'Step 3']" },
      { name: 'current', type: N, def: '0' },
      { name: 'variant', type: "'timeline' | 'steps'", def: "'timeline'" },
      { name: 'expanded', type: B, def: 'false' }
    ],
    jsx: `if (variant === 'steps') {
    return (
      <div className="pg-steps">
        {steps.map((step, i) => (
          <span key={step} className={\`pg-stepitem \${i <= current ? 'pg-on' : ''}\`}><b>{i + 1}</b>{step}</span>
        ))}
      </div>
    );
  }

  return (
    <section className="pg-block">
      <div className="pg-timeline">
        {steps.map((step, i) => (
          <div key={step} className={\`pg-tlrow \${i <= current ? 'pg-on' : ''}\`}>
            <span className="pg-tldot" />
            <div><strong>{step}</strong>{expanded ? <div className="pg-line pg-short" /> : null}</div>
          </div>
        ))}
      </div>
    </section>
  );`,
    jsxRaw: true,
    vue: `<div v-if="variant === 'steps'" class="pg-steps">
    <span v-for="(step, i) in steps" :key="step" :class="['pg-stepitem', i <= current ? 'pg-on' : '']"><b>{{ i + 1 }}</b>{{ step }}</span>
  </div>
  <section v-else class="pg-block">
    <div class="pg-timeline">
      <div v-for="(step, i) in steps" :key="step" :class="['pg-tlrow', i <= current ? 'pg-on' : '']">
        <span class="pg-tldot" />
        <div><strong>{{ step }}</strong><div v-if="expanded" class="pg-line pg-short" /></div>
      </div>
    </div>
  </section>`
  },

  Chart: {
    summary: 'Bar chart placeholder. Swap the body for Recharts or Chart.js.',
    props: [
      { name: 'title', type: S, def: "'Chart'" },
      { name: 'kind', type: "'bar' | 'line' | 'area'", def: "'bar'" },
      { name: 'loading', type: B, def: 'false' }
    ],
    helpers: ['times'],
    imports: ['LoadingBlock'],
    jsx: `// TODO: replace the placeholder bars with a real chart library
  // (Recharts, Chart.js or visx) once the analytics endpoints return data.
  if (loading) return <LoadingBlock title={title} rows={3} />;

  return (
    <section className="pg-block">
      <h3>{title}</h3>
      <div className={\`pg-chart pg-chart-\${kind}\`}>
        {times(12, (i) => <span key={i} style={{ height: \`\${25 + ((i * 37) % 70)}%\` }} />)}
      </div>
    </section>
  );`,
    jsxRaw: true,
    vue: `<LoadingBlock v-if="loading" :title="title" :rows="3" />
  <section v-else class="pg-block">
    <h3>{{ title }}</h3>
    <div :class="\`pg-chart pg-chart-\${kind}\`">
      <span v-for="i in 12" :key="i" :style="{ height: \`\${25 + (((i - 1) * 37) % 70)}%\` }" />
    </div>
  </section>`,
    vueImports: ["import LoadingBlock from './LoadingBlock.vue';"]
  },

  StatCards: {
    summary: 'KPI tiles, meters, ratings and badges.',
    props: [
      { name: 'title', type: S, optional: true },
      { name: 'variant', type: "'cards' | 'meter' | 'rating' | 'badge' | 'badges' | 'progress'", def: "'cards'" },
      { name: 'count', type: N, def: '4' }
    ],
    helpers: ['times'],
    jsx: `if (variant === 'meter') {
    return (
      <section className="pg-block">
        <h3>{title || 'Usage'}</h3>
        <div className="pg-card">
          <div className="pg-bar"><span style={{ width: '62%' }} /></div>
          <small className="pg-muted">62% of your monthly limit</small>
        </div>
      </section>
    );
  }

  if (variant === 'rating') {
    return (
      <section className="pg-block">
        <div className="pg-card pg-rating">
          <b>4.8</b><span>★★★★★</span><small className="pg-muted">Based on 128 reviews</small>
        </div>
      </section>
    );
  }

  if (variant === 'badge') return <span className="pg-badge pg-badge-solid">{title || 'Verified'}</span>;

  if (variant === 'badges') {
    return (
      <section className="pg-block">
        <h3>{title || 'Achievements'}</h3>
        <div className="pg-strip">{times(4, (i) => <span key={i} className="pg-medal" />)}</div>
      </section>
    );
  }

  if (variant === 'progress') {
    return (
      <section className="pg-block">
        <h3>{title || 'Progress'}</h3>
        {times(3, (i) => (
          <div key={i} className="pg-row">
            <div className="pg-grow">
              <div className="pg-line pg-short" />
              <div className="pg-bar"><span style={{ width: \`\${35 + i * 25}%\` }} /></div>
            </div>
          </div>
        ))}
      </section>
    );
  }

  return (
    <section className="pg-block">
      {title ? <h3>{title}</h3> : null}
      <div className={\`pg-grid pg-grid-\${Math.min(count, 4)}\`}>
        {times(count, (i) => (
          <div key={i} className="pg-card pg-statcard">
            <small className="pg-muted">Metric {i + 1}</small>
            <b>{(i + 3) * 128}</b>
            <small className="pg-up">+{4 + i}%</small>
          </div>
        ))}
      </div>
    </section>
  );`,
    jsxRaw: true,
    vue: `<section v-if="variant === 'meter'" class="pg-block">
    <h3>{{ title || 'Usage' }}</h3>
    <div class="pg-card">
      <div class="pg-bar"><span :style="{ width: '62%' }" /></div>
      <small class="pg-muted">62% of your monthly limit</small>
    </div>
  </section>
  <section v-else-if="variant === 'rating'" class="pg-block">
    <div class="pg-card pg-rating"><b>4.8</b><span>★★★★★</span><small class="pg-muted">Based on 128 reviews</small></div>
  </section>
  <span v-else-if="variant === 'badge'" class="pg-badge pg-badge-solid">{{ title || 'Verified' }}</span>
  <section v-else-if="variant === 'badges'" class="pg-block">
    <h3>{{ title || 'Achievements' }}</h3>
    <div class="pg-strip"><span v-for="i in 4" :key="i" class="pg-medal" /></div>
  </section>
  <section v-else-if="variant === 'progress'" class="pg-block">
    <h3>{{ title || 'Progress' }}</h3>
    <div v-for="i in 3" :key="i" class="pg-row">
      <div class="pg-grow">
        <div class="pg-line pg-short" />
        <div class="pg-bar"><span :style="{ width: \`\${10 + i * 25}%\` }" /></div>
      </div>
    </div>
  </section>
  <section v-else class="pg-block">
    <h3 v-if="title">{{ title }}</h3>
    <div :class="\`pg-grid pg-grid-\${Math.min(count, 4)}\`">
      <div v-for="i in count" :key="i" class="pg-card pg-statcard">
        <small class="pg-muted">Metric {{ i }}</small>
        <b>{{ (i + 2) * 128 }}</b>
        <small class="pg-up">+{{ 3 + i }}%</small>
      </div>
    </div>
  </section>`
  },

  /* --------------------------------------------------------- surfaces */

  Panel: {
    summary: 'Side and summary cards. Fourteen variants — the workhorse primitive.',
    props: [
      { name: 'title', type: S, optional: true },
      { name: 'variant', type: S, def: "'default'" },
      { name: 'actions', type: 'string[]', optional: true },
      { name: 'primary', type: S, optional: true },
      { name: 'secondary', type: S, optional: true },
      { name: 'body', type: S, optional: true },
      { name: 'lines', type: N, def: '3' },
      { name: 'groups', type: 'string[]', optional: true },
      { name: 'items', type: 'string[]', optional: true },
      { name: 'fields', type: 'string[]', optional: true }
    ],
    helpers: ['times', 'formatMoney'],
    jsx: `const heading = title ? <h4>{title}</h4> : null;

  switch (variant) {
    case 'actions':
      return (
        <aside className="pg-card">
          {heading}
          <div className="pg-btncol">
            {(actions || [primary || 'Primary action', 'Secondary action']).map((action, i) => (
              <button key={action} type="button" className={\`pg-btn \${i === 0 ? 'pg-btn-primary' : 'pg-btn-ghost'}\`}>{action}</button>
            ))}
          </div>
        </aside>
      );
    case 'action':
      return (
        <aside className="pg-card">
          {heading}
          <div className="pg-line" />
          <div className="pg-btncol">
            <button type="button" className="pg-btn pg-btn-primary">{primary || 'Continue'}</button>
            {secondary ? <button type="button" className="pg-btn pg-btn-ghost">{secondary}</button> : null}
          </div>
        </aside>
      );
    case 'summary':
      return (
        <aside className="pg-card">
          {heading}
          {times(lines, (i) => (
            <div key={i} className="pg-row pg-tight">
              <span className="pg-line pg-short" />
              <span className="pg-muted">{formatMoney((i + 1) * 250)}</span>
            </div>
          ))}
          <div className="pg-row pg-total"><strong>Total</strong><strong>{formatMoney(1000)}</strong></div>
        </aside>
      );
    case 'help':
      return (
        <aside className="pg-card pg-help">
          {heading}
          <p className="pg-sub">{body || 'Short guidance that explains what happens after this step.'}</p>
        </aside>
      );
    case 'insight':
      return <aside className="pg-card pg-insight">{heading}<div className="pg-line" /><div className="pg-line pg-short" /></aside>;
    case 'filters':
      return (
        <aside className="pg-card">
          {heading || <h4>Filters</h4>}
          {(groups || ['Category', 'Price', 'Rating']).map((group) => (
            <div key={group} className="pg-filtergroup">
              <small className="pg-muted">{group}</small>
              {times(3, (i) => (
                <div key={i} className="pg-row pg-tight"><span className="pg-check" /><span className="pg-line pg-short" /></div>
              ))}
            </div>
          ))}
        </aside>
      );
    case 'nav':
      return (
        <aside className="pg-card pg-sectionnav">
          {(items || ['Section']).map((item, i) => (
            <a key={item} className={i === 0 ? 'pg-on' : undefined}>{item}</a>
          ))}
        </aside>
      );
    case 'settings':
      return (
        <section className="pg-card">
          {heading}
          {(fields || ['Field']).map((field) => (
            <div key={field} className="pg-field">
              <label htmlFor={\`field-\${field}\`}>{field}</label>
              <input id={\`field-\${field}\`} className="pg-input" />
            </div>
          ))}
          <button type="button" className="pg-btn pg-btn-primary">Save changes</button>
        </section>
      );
    case 'balance':
      return (
        <section className="pg-card pg-balance">
          {heading || <h4>Balance</h4>}
          <b className="pg-amount">{formatMoney(24860)}</b>
          <div className="pg-btnrow">
            {(actions || ['Add money', 'Withdraw']).map((action, i) => (
              <button key={action} type="button" className={\`pg-btn \${i === 0 ? 'pg-btn-primary' : 'pg-btn-ghost'}\`}>{action}</button>
            ))}
          </div>
        </section>
      );
    case 'next':
      return (
        <section className="pg-card pg-next">
          {heading || <h4>Up next</h4>}
          <strong>Tomorrow, 10:30</strong>
          <div className="pg-line pg-short" />
          <div className="pg-btnrow">
            <button type="button" className="pg-btn pg-btn-chip">View</button>
            <button type="button" className="pg-btn pg-btn-chip">Reschedule</button>
          </div>
        </section>
      );
    case 'upload':
      return (
        <section className="pg-card pg-upload">
          {heading || <h4>Add files</h4>}
          <span className="pg-sub">Drop files here or browse</span>
        </section>
      );
    case 'fields':
      return (
        <aside className="pg-card">
          {heading}
          {times(4, (i) => (
            <div key={i} className="pg-field"><span className="pg-line pg-short" /><span className="pg-input" /></div>
          ))}
        </aside>
      );
    default:
      return <aside className="pg-card">{heading}<div className="pg-line" /><div className="pg-line pg-short" /></aside>;
  }`,
    jsxRaw: true,
    vue: `<aside v-if="variant === 'actions'" class="pg-card">
    <h4 v-if="title">{{ title }}</h4>
    <div class="pg-btncol">
      <button v-for="(action, i) in (actions || [primary || 'Primary action', 'Secondary action'])" :key="action" type="button" :class="['pg-btn', i === 0 ? 'pg-btn-primary' : 'pg-btn-ghost']">{{ action }}</button>
    </div>
  </aside>
  <aside v-else-if="variant === 'action'" class="pg-card">
    <h4 v-if="title">{{ title }}</h4>
    <div class="pg-line" />
    <div class="pg-btncol">
      <button type="button" class="pg-btn pg-btn-primary">{{ primary || 'Continue' }}</button>
      <button v-if="secondary" type="button" class="pg-btn pg-btn-ghost">{{ secondary }}</button>
    </div>
  </aside>
  <aside v-else-if="variant === 'summary'" class="pg-card">
    <h4 v-if="title">{{ title }}</h4>
    <div v-for="i in lines" :key="i" class="pg-row pg-tight">
      <span class="pg-line pg-short" />
      <span class="pg-muted">{{ formatMoney(i * 250) }}</span>
    </div>
    <div class="pg-row pg-total"><strong>Total</strong><strong>{{ formatMoney(1000) }}</strong></div>
  </aside>
  <aside v-else-if="variant === 'help'" class="pg-card pg-help">
    <h4 v-if="title">{{ title }}</h4>
    <p class="pg-sub">{{ body || 'Short guidance that explains what happens after this step.' }}</p>
  </aside>
  <aside v-else-if="variant === 'insight'" class="pg-card pg-insight">
    <h4 v-if="title">{{ title }}</h4><div class="pg-line" /><div class="pg-line pg-short" />
  </aside>
  <aside v-else-if="variant === 'filters'" class="pg-card">
    <h4>{{ title || 'Filters' }}</h4>
    <div v-for="group in (groups || ['Category', 'Price', 'Rating'])" :key="group" class="pg-filtergroup">
      <small class="pg-muted">{{ group }}</small>
      <div v-for="i in 3" :key="i" class="pg-row pg-tight"><span class="pg-check" /><span class="pg-line pg-short" /></div>
    </div>
  </aside>
  <aside v-else-if="variant === 'nav'" class="pg-card pg-sectionnav">
    <a v-for="(item, i) in (items || ['Section'])" :key="item" :class="i === 0 ? 'pg-on' : undefined">{{ item }}</a>
  </aside>
  <section v-else-if="variant === 'settings'" class="pg-card">
    <h4 v-if="title">{{ title }}</h4>
    <div v-for="field in (fields || ['Field'])" :key="field" class="pg-field">
      <label :for="\`field-\${field}\`">{{ field }}</label>
      <input :id="\`field-\${field}\`" class="pg-input" />
    </div>
    <button type="button" class="pg-btn pg-btn-primary">Save changes</button>
  </section>
  <section v-else-if="variant === 'balance'" class="pg-card pg-balance">
    <h4>{{ title || 'Balance' }}</h4>
    <b class="pg-amount">{{ formatMoney(24860) }}</b>
    <div class="pg-btnrow">
      <button v-for="(action, i) in (actions || ['Add money', 'Withdraw'])" :key="action" type="button" :class="['pg-btn', i === 0 ? 'pg-btn-primary' : 'pg-btn-ghost']">{{ action }}</button>
    </div>
  </section>
  <section v-else-if="variant === 'next'" class="pg-card pg-next">
    <h4>{{ title || 'Up next' }}</h4>
    <strong>Tomorrow, 10:30</strong>
    <div class="pg-line pg-short" />
    <div class="pg-btnrow">
      <button type="button" class="pg-btn pg-btn-chip">View</button>
      <button type="button" class="pg-btn pg-btn-chip">Reschedule</button>
    </div>
  </section>
  <section v-else-if="variant === 'upload'" class="pg-card pg-upload">
    <h4>{{ title || 'Add files' }}</h4>
    <span class="pg-sub">Drop files here or browse</span>
  </section>
  <aside v-else-if="variant === 'fields'" class="pg-card">
    <h4 v-if="title">{{ title }}</h4>
    <div v-for="i in 4" :key="i" class="pg-field"><span class="pg-line pg-short" /><span class="pg-input" /></div>
  </aside>
  <aside v-else class="pg-card">
    <h4 v-if="title">{{ title }}</h4><div class="pg-line" /><div class="pg-line pg-short" />
  </aside>`
  },

  MapBlock: {
    summary: 'Map placeholder with pins. Swap in Leaflet or the Maps SDK.',
    props: [
      { name: 'pins', type: N, def: '4' },
      { name: 'compact', type: B, def: 'false' },
      { name: 'route', type: B, def: 'false' }
    ],
    helpers: ['times'],
    jsx: `// TODO: mount a real map here (Leaflet, MapLibre or the Google Maps SDK).
  // LocationService already returns coordinates in [lng, lat] order.
  return (
    <section className={\`pg-map \${compact ? 'pg-map-sm' : ''}\`}>
      <div className="pg-mapgrid" />
      {times(pins, (i) => (
        <span key={i} className="pg-pin" style={{ left: \`\${15 + i * 17}%\`, top: \`\${25 + ((i * 13) % 45)}%\` }} />
      ))}
      {route ? <span className="pg-route" /> : null}
    </section>
  );`,
    jsxRaw: true,
    vue: `<section :class="['pg-map', compact ? 'pg-map-sm' : '']">
    <div class="pg-mapgrid" />
    <span
      v-for="i in pins"
      :key="i"
      class="pg-pin"
      :style="{ left: \`\${15 + (i - 1) * 17}%\`, top: \`\${25 + (((i - 1) * 13) % 45)}%\` }"
    />
    <span v-if="route" class="pg-route" />
  </section>`
  },

  Chat: {
    summary: 'Message thread and composer.',
    props: [
      { name: 'variant', type: "'thread' | 'input'", def: "'thread'" },
      { name: 'messages', type: N, def: '5' },
      { name: 'placeholder', type: S, def: "'Write a message'" }
    ],
    helpers: ['times'],
    state: true,
    jsx: `const [draft, setDraft] = useState('');

  if (variant === 'input') {
    return (
      <form className="pg-searchrow" onSubmit={(event) => { event.preventDefault(); setDraft(''); }}>
        <input
          className="pg-input"
          value={draft}
          placeholder={placeholder}
          aria-label={placeholder}
          onChange={(event) => setDraft(event.target.value)}
        />
        <button type="submit" className="pg-btn pg-btn-primary">Send</button>
      </form>
    );
  }

  return (
    <section className="pg-chat">
      {times(messages, (i) => (
        <div key={i} className={\`pg-bubble \${i % 2 ? 'pg-bubble-me' : ''}\`}>
          <div className="pg-line" />
          {i % 3 === 0 ? <div className="pg-line pg-short" /> : null}
        </div>
      ))}
    </section>
  );`,
    jsxRaw: true,
    jsxImports: ["import { useState } from 'react';"],
    vue: `<form v-if="variant === 'input'" class="pg-searchrow" @submit.prevent="$emit('send', draft); draft = ''">
    <input v-model="draft" class="pg-input" :placeholder="placeholder" :aria-label="placeholder" />
    <button type="submit" class="pg-btn pg-btn-primary">Send</button>
  </form>
  <section v-else class="pg-chat">
    <div v-for="i in messages" :key="i" :class="['pg-bubble', i % 2 === 0 ? 'pg-bubble-me' : '']">
      <div class="pg-line" />
      <div v-if="(i - 1) % 3 === 0" class="pg-line pg-short" />
    </div>
  </section>`,
    vueSetup: "const draft = ref('');",
    vueImports: ["import { ref } from 'vue';"],
    vueEmits: ['send']
  },

  Media: {
    summary: 'Image or video block.',
    props: [
      { name: 'variant', type: "'block' | 'video'", def: "'block'" },
      { name: 'caption', type: S, optional: true }
    ],
    jsx: `if (variant === 'video') {
    return (
      <section className="pg-video">
        <button type="button" className="pg-play" aria-label="Play">▶</button>
      </section>
    );
  }

  return (
    <section className="pg-mediablock">
      {caption ? <small className="pg-muted">{caption}</small> : null}
    </section>
  );`,
    jsxRaw: true,
    vue: `<section v-if="variant === 'video'" class="pg-video">
    <button type="button" class="pg-play" aria-label="Play">▶</button>
  </section>
  <section v-else class="pg-mediablock">
    <small v-if="caption" class="pg-muted">{{ caption }}</small>
  </section>`
  },

  Editor: {
    summary: 'Text surfaces: composer, rich editor, input and output panels.',
    props: [
      { name: 'variant', type: "'rich' | 'composer' | 'input' | 'output' | 'read'", def: "'rich'" },
      { name: 'title', type: S, optional: true },
      { name: 'placeholder', type: S, optional: true },
      { name: 'fields', type: 'string[]', optional: true },
      { name: 'paragraphs', type: N, def: '2' },
      { name: 'blocks', type: N, def: '3' }
    ],
    helpers: ['times'],
    jsx: `if (variant === 'read') {
    return (
      <section className="pg-block">
        {title ? <h3>{title}</h3> : null}
        {times(paragraphs, (i) => (
          <div key={i} className="pg-para">
            {times(4, (j) => <div key={j} className="pg-line" />)}
            <div className="pg-line pg-short" />
          </div>
        ))}
      </section>
    );
  }

  if (variant === 'composer') {
    return (
      <section className="pg-card">
        <input className="pg-input" placeholder={placeholder || 'Share an update'} aria-label="Composer" />
        <div className="pg-btnrow">
          <button type="button" className="pg-btn pg-btn-chip">Photo</button>
          <button type="button" className="pg-btn pg-btn-primary">Post</button>
        </div>
      </section>
    );
  }

  if (variant === 'input') {
    return (
      <aside className="pg-card">
        {title ? <h4>{title}</h4> : null}
        {(fields || ['input']).map((field) => (
          <div key={field} className="pg-field">
            <label htmlFor={\`editor-\${field}\`}>{field}</label>
            <textarea id={\`editor-\${field}\`} className="pg-textarea" />
          </div>
        ))}
        <button type="button" className="pg-btn pg-btn-primary">Run</button>
      </aside>
    );
  }

  if (variant === 'output') {
    return (
      <section className="pg-card pg-output">
        {title ? <h4>{title}</h4> : null}
        {times(blocks, (i) => (
          <div key={i} className="pg-para">{times(3, (j) => <div key={j} className="pg-line" />)}</div>
        ))}
      </section>
    );
  }

  return (
    <section className="pg-card pg-editorarea">
      <span className="pg-muted">{placeholder || 'Start writing'}</span>
    </section>
  );`,
    jsxRaw: true,
    vue: `<section v-if="variant === 'read'" class="pg-block">
    <h3 v-if="title">{{ title }}</h3>
    <div v-for="i in paragraphs" :key="i" class="pg-para">
      <div v-for="j in 4" :key="j" class="pg-line" />
      <div class="pg-line pg-short" />
    </div>
  </section>
  <section v-else-if="variant === 'composer'" class="pg-card">
    <input class="pg-input" :placeholder="placeholder || 'Share an update'" aria-label="Composer" />
    <div class="pg-btnrow">
      <button type="button" class="pg-btn pg-btn-chip">Photo</button>
      <button type="button" class="pg-btn pg-btn-primary">Post</button>
    </div>
  </section>
  <aside v-else-if="variant === 'input'" class="pg-card">
    <h4 v-if="title">{{ title }}</h4>
    <div v-for="field in (fields || ['input'])" :key="field" class="pg-field">
      <label :for="\`editor-\${field}\`">{{ field }}</label>
      <textarea :id="\`editor-\${field}\`" class="pg-textarea" />
    </div>
    <button type="button" class="pg-btn pg-btn-primary">Run</button>
  </aside>
  <section v-else-if="variant === 'output'" class="pg-card pg-output">
    <h4 v-if="title">{{ title }}</h4>
    <div v-for="i in blocks" :key="i" class="pg-para"><div v-for="j in 3" :key="j" class="pg-line" /></div>
  </section>
  <section v-else class="pg-card pg-editorarea">
    <span class="pg-muted">{{ placeholder || 'Start writing' }}</span>
  </section>`
  },

  FloatingButton: {
    summary: 'Floating action button, badge or inline action.',
    props: [
      { name: 'label', type: S, def: "'Action'" },
      { name: 'variant', type: "'fab' | 'icon' | 'inline' | 'status'", def: "'fab'" }
    ],
    jsx: `if (variant === 'status') return <span className="pg-badge pg-badge-warn">{label}</span>;
  if (variant === 'icon') return <button type="button" className="pg-btn pg-btn-chip">{label}</button>;
  if (variant === 'inline') return <button type="button" className="pg-btn pg-btn-primary">{label}</button>;
  return <button type="button" className="pg-fab">{label}</button>;`,
    jsxRaw: true,
    vue: `<span v-if="variant === 'status'" class="pg-badge pg-badge-warn">{{ label }}</span>
  <button v-else-if="variant === 'icon'" type="button" class="pg-btn pg-btn-chip">{{ label }}</button>
  <button v-else-if="variant === 'inline'" type="button" class="pg-btn pg-btn-primary">{{ label }}</button>
  <button v-else type="button" class="pg-fab">{{ label }}</button>`
  },

  /* ------------------------------------------------------------ forms */

  Form: {
    summary: 'Generic form with labelled fields and a submit button.',
    props: [
      { name: 'fields', type: 'string[]', def: "['field']" },
      { name: 'submitLabel', type: S, def: "'Submit'" },
      { name: 'compact', type: B, def: 'false' },
      { name: 'onSubmit', type: '(values: Record<string, string>) => void | Promise<void>', optional: true }
    ],
    state: true,
    helpers: ['titleCase'],
    jsx: `const [values, setValues] = useState({}${TS(' as Record<string, string>')});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(${TS('null as string | null')}${TS('', 'null')});

  async function handleSubmit(event${TS(': React.FormEvent')}) {
    event.preventDefault();
    if (!onSubmit) return;
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit(values);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Something went wrong.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className={\`pg-card \${compact ? 'pg-compact' : ''}\`} onSubmit={handleSubmit}>
      {fields.map((field) => (
        <div key={field} className="pg-field">
          <label htmlFor={\`form-\${field}\`}>{titleCase(field)}</label>
          <input
            id={\`form-\${field}\`}
            className="pg-input"
            type={/password/i.test(field) ? 'password' : /email/i.test(field) ? 'email' : 'text'}
            value={values[field] || ''}
            onChange={(event) => setValues((current) => ({ ...current, [field]: event.target.value }))}
          />
        </div>
      ))}
      {error ? <p className="pg-error" role="alert">{error}</p> : null}
      <button type="submit" className="pg-btn pg-btn-primary" disabled={submitting}>
        {submitting ? 'Working…' : submitLabel}
      </button>
    </form>
  );`,
    jsxRaw: true,
    jsxImports: ["import { useState } from 'react';"],
    vue: `<form :class="['pg-card', compact ? 'pg-compact' : '']" @submit.prevent="handleSubmit">
    <div v-for="field in fields" :key="field" class="pg-field">
      <label :for="\`form-\${field}\`">{{ titleCase(field) }}</label>
      <input
        :id="\`form-\${field}\`"
        v-model="values[field]"
        class="pg-input"
        :type="/password/i.test(field) ? 'password' : /email/i.test(field) ? 'email' : 'text'"
      />
    </div>
    <p v-if="error" class="pg-error" role="alert">{{ error }}</p>
    <button type="submit" class="pg-btn pg-btn-primary" :disabled="submitting">
      {{ submitting ? 'Working…' : submitLabel }}
    </button>
  </form>`,
    vueSetup: `const values = reactive({});
const submitting = ref(false);
const error = ref(null);

async function handleSubmit() {
  submitting.value = true;
  error.value = null;
  try {
    emit('submit', { ...values });
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'Something went wrong.';
  } finally {
    submitting.value = false;
  }
}`,
    vueImports: ["import { reactive, ref } from 'vue';", "import { titleCase } from '../../utils/format';"],
    vueEmits: ['submit'],
    vueNeedsEmit: true
  },

  AuthCard: {
    summary: 'Centred card that wraps a sign-in or sign-up form.',
    props: [
      { name: 'brand', type: S, def: 'APP_NAME' },
      { name: 'title', type: S, def: "''" },
      { name: 'footerLink', type: S, optional: true },
      { name: 'children', type: 'ReactNode', optional: true, jsxOnly: true }
    ],
    config: ['APP_NAME'],
    jsx: `<section className="pg-authcard">
      <span className="pg-brand">{brand}</span>
      <h2>{title}</h2>
      {children}
      {footerLink ? <a className="pg-authlink" href="#top">{footerLink}</a> : null}
    </section>`,
    jsxImports: ["import type { ReactNode } from 'react';"],
    vue: `<section class="pg-authcard">
    <span class="pg-brand">{{ brand }}</span>
    <h2>{{ title }}</h2>
    <slot />
    <a v-if="footerLink" class="pg-authlink" href="#top">{{ footerLink }}</a>
  </section>`
  },

  PaymentWidget: {
    summary: 'Payment method picker and card fields. Mount the gateway element here.',
    props: [
      { name: 'methods', type: 'string[]', def: "['Card', 'UPI']" }
    ],
    helpers: ['times'],
    jsx: `// TODO: replace the placeholder fields with the gateway's hosted element
  // (Stripe Elements / Razorpay Checkout). Never handle raw card numbers yourself.
  return (
    <section className="pg-card">
      <h4>Payment</h4>
      <div className="pg-btnrow">
        {methods.map((method, i) => (
          <button key={method} type="button" className={\`pg-btn \${i === 0 ? 'pg-btn-primary' : 'pg-btn-ghost'}\`}>{method}</button>
        ))}
      </div>
      {times(2, (i) => (
        <div key={i} className="pg-field"><span className="pg-line pg-short" /><span className="pg-input" /></div>
      ))}
      <button type="button" className="pg-btn pg-btn-primary">Pay now</button>
    </section>
  );`,
    jsxRaw: true,
    vue: `<section class="pg-card">
    <h4>Payment</h4>
    <div class="pg-btnrow">
      <button v-for="(method, i) in methods" :key="method" type="button" :class="['pg-btn', i === 0 ? 'pg-btn-primary' : 'pg-btn-ghost']">{{ method }}</button>
    </div>
    <div v-for="i in 2" :key="i" class="pg-field"><span class="pg-line pg-short" /><span class="pg-input" /></div>
    <button type="button" class="pg-btn pg-btn-primary">Pay now</button>
  </section>`
  },

  Placeholder: {
    summary: 'Fallback for a component name with no primitive behind it yet.',
    props: [{ name: 'label', type: S, def: "'Component'" }],
    jsx: `<section className="pg-placeholder"><code>{label}</code></section>`,
    vue: `<section class="pg-placeholder"><code>{{ label }}</code></section>`
  }
};

/**
 * Two components that are not spec primitives but every page needs, because the
 * brief asks for loading and empty states and a generated page has to have
 * somewhere to put them.
 */
export const SUPPORT_COMPONENTS = {
  EmptyState: {
    summary: 'Shown when a collection is legitimately empty.',
    props: [
      { name: 'title', type: S, def: "'Nothing here yet'" },
      { name: 'body', type: S, optional: true },
      { name: 'action', type: S, optional: true }
    ],
    jsx: `<section className="pg-empty">
      <div className="pg-empty-icon" aria-hidden="true" />
      <h3>{title}</h3>
      {body ? <p className="pg-sub">{body}</p> : null}
      {action ? <button type="button" className="pg-btn pg-btn-primary">{action}</button> : null}
    </section>`,
    vue: `<section class="pg-empty">
    <div class="pg-empty-icon" aria-hidden="true" />
    <h3>{{ title }}</h3>
    <p v-if="body" class="pg-sub">{{ body }}</p>
    <button v-if="action" type="button" class="pg-btn pg-btn-primary">{{ action }}</button>
  </section>`
  },

  LoadingBlock: {
    summary: 'Skeleton rows shown while a request is in flight.',
    props: [
      { name: 'title', type: S, optional: true },
      { name: 'rows', type: N, def: '3' }
    ],
    helpers: ['times'],
    jsx: `<section className="pg-block" aria-busy="true" aria-live="polite">
      {title ? <h3>{title}</h3> : null}
      <div className="pg-list">
        {times(rows, (i) => (
          <div key={i} className="pg-row"><div className="pg-grow"><div className="pg-skeleton" /></div></div>
        ))}
      </div>
      <span className="pg-visually-hidden">Loading…</span>
    </section>`,
    vue: `<section class="pg-block" aria-busy="true" aria-live="polite">
    <h3 v-if="title">{{ title }}</h3>
    <div class="pg-list">
      <div v-for="i in rows" :key="i" class="pg-row"><div class="pg-grow"><div class="pg-skeleton" /></div></div>
    </div>
    <span class="pg-visually-hidden">Loading…</span>
  </section>`
  },

  ErrorState: {
    summary: 'Shown when a request fails. Pairs with the route error boundary.',
    props: [
      { name: 'title', type: S, def: "'Something went wrong'" },
      { name: 'body', type: S, optional: true },
      { name: 'onRetry', type: '() => void', optional: true }
    ],
    jsx: `<section className="pg-empty pg-error-state" role="alert">
      <h3>{title}</h3>
      <p className="pg-sub">{body || 'The request did not complete. Try again in a moment.'}</p>
      {onRetry ? <button type="button" className="pg-btn pg-btn-primary" onClick={onRetry}>Try again</button> : null}
    </section>`,
    vue: `<section class="pg-empty pg-error-state" role="alert">
    <h3>{{ title }}</h3>
    <p class="pg-sub">{{ body || 'The request did not complete. Try again in a moment.' }}</p>
    <button v-if="onRetry" type="button" class="pg-btn pg-btn-primary" @click="onRetry">Try again</button>
  </section>`
  }
};

/**
 * Marker used inside primitive bodies for a fragment that only exists in
 * TypeScript. Resolved by the emitter, which knows the target language.
 */
function TS(annotation, jsFallback = '') {
  return ` TS:${annotation} ${jsFallback} `;
}

/** Resolve the TS markers in a body for one language. */
export function resolveLanguage(source, typescript) {
  return String(source).replace(/ TS:([^ ]*) ([^ ]*) /g, (_, tsPart, jsPart) =>
    typescript ? tsPart : jsPart
  );
}

export const PRIMITIVE_NAMES = Object.keys(PRIMITIVES);
export const SUPPORT_NAMES = Object.keys(SUPPORT_COMPONENTS);
