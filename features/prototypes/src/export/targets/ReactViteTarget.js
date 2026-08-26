import { FrameworkTarget, registerTarget } from './FrameworkTarget.js';
import { PRIMITIVES, SUPPORT_COMPONENTS, resolveLanguage } from './primitives.js';
import { pascal } from '../model/ProjectModel.js';

/**
 * React + Vite + React Router. The first concrete target.
 *
 * The output is a frontend the founder can actually run: `npm install`,
 * `npm run dev`, and the same screens they clicked through in the preview open
 * in their browser as real components with real routes.
 *
 * Two rules shaped everything here.
 *
 * **It must look identical to the preview.** Not similar — identical. The
 * preview and the export share the class names (`src/renderers/styles.js`), the
 * primitive bodies (`primitives.js`) and the theme's custom properties. So the
 * emitter's job is only to restate them as components; if a founder shows the
 * preview to a designer and the developer opens the export, they are looking at
 * the same thing.
 *
 * **It must not pretend to have a backend.** The project model knows the
 * endpoints and entities, and emitting a half-working Express server would be
 * the kind of scaffolding that costs more to delete than to write. Instead the
 * pages render against typed fixtures, the API contract ships as documentation
 * and types, and the README says plainly which half exists.
 */
export class ReactViteTarget extends FrameworkTarget {
  static id = 'react-vite';
  static label = 'React + Vite';

  get devPort() {
    return 5173;
  }

  /* ------------------------------------------------------------- helpers */

  /** `Hero.tsx` / `Hero.jsx` */
  #componentFile(name) {
    return `src/components/${name}.${this.componentExt}`;
  }

  /**
   * Emit one primitive as a component.
   *
   * `props` is declarative, so destructuring, defaults and the TS prop
   * interface are all derived from the same list — they cannot drift apart the
   * way three hand-written copies would.
   */
  #component(name, def) {
    const ts = this.ts;
    const props = def.props || [];

    const propType = `${name}Props`;
    const iface = ts
      ? `interface ${propType} {\n${props
          .map((p) => `  ${p.name}${p.optional || p.def !== undefined ? '?' : ''}: ${p.type};`)
          .join('\n')}\n}\n\n`
      : '';

    const destructure = props.length
      ? `{ ${props.map((p) => (p.def !== undefined ? `${p.name} = ${p.def}` : p.name)).join(', ')} }`
      : '';
    const signature = props.length
      ? `${destructure}${ts ? `: ${propType}` : ''}`
      : '';

    const body = resolveLanguage(def.jsx, ts);
    // A body that starts with markup is an expression; one that starts with a
    // statement (an early `if`, a `const`) is already a function body.
    const isExpression = body.trimStart().startsWith('<');
    const inner = isExpression ? `  return (\n    ${body.trim()}\n  );` : `  ${body.trim()}`;

    // Imports are derived from the body, not declared alongside it. A hand-kept
    // import list is a second source of truth that goes stale the first time
    // someone edits a primitive and forgets — and the failure only shows up
    // after the founder has already downloaded the zip.
    const hooks = ['useState', 'useEffect', 'useMemo', 'useCallback', 'useRef', 'useId']
      .filter((hook) => new RegExp(`\\b${hook}\\s*[(<]`).test(body));
    // Prop *types* count as usage too: `children: ReactNode` needs the import
    // even when the body never names it.
    const typeSurface = `${body}\n${props.map((p) => p.type).join('\n')}`;
    const reactTypes = ts
      ? ['ReactNode', 'FormEvent', 'ChangeEvent', 'MouseEvent'].filter((type) => new RegExp(`\\b${type}\\b`).test(typeSurface))
      : [];
    const support = Object.keys(SUPPORT_COMPONENTS).filter(
      (component) => component !== name && new RegExp(`<${component}\\b`).test(body)
    );

    const lines = [
      hooks.length ? `import { ${hooks.join(', ')} } from 'react';` : '',
      reactTypes.length ? `import type { ${reactTypes.join(', ')} } from 'react';` : '',
      /<Link\b/.test(body) ? `import { Link } from 'react-router-dom';` : '',
      ...support.map((component) => `import { ${component} } from './${component}';`),
      def.helpers?.length ? `import { ${def.helpers.join(', ')} } from '../lib/helpers';` : '',
      def.config?.length ? `import { ${def.config.join(', ')} } from '../data/config';` : '',
      ts && def.types?.length ? `import type { ${def.types.join(', ')} } from '../types';` : ''
    ].filter(Boolean);

    const imports = lines.length ? `${lines.join('\n')}\n` : '';

    return `${imports}${imports ? '\n' : ''}/** ${def.summary} */
${iface}export function ${name}(${signature}) {
${inner}
}
`;
  }

  /**
   * Emit one page.
   *
   * The regions come out of the model as a tree of `{primitive, props,
   * children}`, which is exactly a JSX element with the names already resolved,
   * so this is a straight recursive serialisation and not a translation.
   */
  #page(page) {
    const used = new Set();
    const dropped = new Set();

    const renderNode = (node, depth) => {
      used.add(node.primitive);
      const pad = '  '.repeat(depth);

      // Only props the primitive declares, and only values it can hold.
      //
      // The screen generator emits a superset — hints like `showBack` that the
      // HTML preview also ignores, and the occasional variant outside a
      // declared union (`view="week"` on a Calendar that knows month and mini).
      // Forwarding either fails `tsc` on the founder's first `npm run build`,
      // and a project that does not compile is not an export.
      //
      // Dropping is the right repair rather than widening the union, because a
      // dropped prop falls back to the component's default — which is exactly
      // what the HTML preview does with the same value. Parity is preserved in
      // both directions. Everything dropped is listed in the file header, so
      // this is visible rather than quietly lossy.
      const spec = PRIMITIVES[node.primitive] || SUPPORT_COMPONENTS[node.primitive];
      const declared = new Map((spec?.props || []).map((p) => [p.name, p]));

      const props = Object.entries(node.props || {})
        .filter(([key, value]) => {
          if (value === undefined || value === null || value === '') return false;

          const prop = declared.get(key);
          if (!prop) { dropped.add(`${node.primitive}.${key}`); return false; }

          if (typeof value === 'string' && prop.type.includes('|')) {
            const allowed = prop.type.split('|').map((part) => part.trim().replace(/^'|'$/g, ''));
            if (!allowed.includes(value)) { dropped.add(`${node.primitive}.${key}="${value}"`); return false; }
          }
          return true;
        })
        .map(([key, value]) => {
          if (typeof value === 'string') return `${key}={${JSON.stringify(value)}}`;
          if (typeof value === 'boolean') return value ? key : `${key}={false}`;
          return `${key}={${JSON.stringify(value)}}`;
        })
        .join(' ');

      const children = (node.children || []).map((child) => renderNode(child, depth + 1)).join('\n');
      const open = `${pad}<${node.primitive}${props ? ` ${props}` : ''}`;
      return children ? `${open}>\n${children}\n${pad}</${node.primitive}>` : `${open} />`;
    };

    const regions = page.regionOrder
      .filter((region) => (page.regions[region] || []).length)
      .map((region) => {
        const nodes = page.regions[region].map((node) => renderNode(node, 4)).join('\n');
        return `      <div className="pg-region pg-region-${region}">\n${nodes}\n      </div>`;
      })
      .join('\n');

    const imports = [...used].sort();
    const componentImport = imports.length
      ? `import { ${imports.join(', ')} } from '../components';\n`
      : '';

    return `${componentImport}
/**
 * ${page.title}
 *
 * Route:  ${page.route}
 * Goal:   ${page.goal || '—'}
 * Source: ${page.origin}${page.module ? ` · module ${page.module}` : ''}${
      dropped.size
        ? `\n *\n * Spec props with no matching component prop, dropped rather than forwarded:\n * ${[...dropped].sort().join(', ')}`
        : ''
    }
 */
export default function ${page.component}() {
  return (
    <div className="pg-screen pg-chrome-${page.chrome}" data-screen="${page.id}">
${regions}
    </div>
  );
}
`;
  }

  /* --------------------------------------------------------------- files */

  files() {
    const model = this.model;
    const ts = this.ts;
    const ext = this.ext;
    const cx = this.componentExt;
    const files = {};

    /* -- components ---------------------------------------------------- */

    const needed = new Set(model.primitives);
    for (const name of needed) {
      const def = PRIMITIVES[name];
      if (def) files[this.#componentFile(name)] = this.#component(name, def);
    }
    for (const [name, def] of Object.entries(SUPPORT_COMPONENTS)) {
      files[this.#componentFile(name)] = this.#component(name, def);
    }

    const exported = [...needed].filter((n) => PRIMITIVES[n]).concat(Object.keys(SUPPORT_COMPONENTS)).sort();
    files[`src/components/index.${ext}`] =
      `/** Barrel for every component this prototype uses. */\n${exported
        .map((name) => `export { ${name} } from './${name}';`)
        .join('\n')}\n`;

    /* -- pages and routing --------------------------------------------- */

    for (const page of model.pages) {
      files[`src/pages/${page.file}.${cx}`] = this.#page(page);
    }

    const routeImports = model.pages
      .map((p) => `import ${p.component} from './pages/${p.file}';`)
      .join('\n');

    files[`src/routes.${cx}`] = `${routeImports}

${this.tsOnly(`import type { ComponentType } from 'react';

export interface RouteRecord {
  id: string;
  path: string;
  title: string;
  persona: string;
  chrome: string;
  isPublic: boolean;
  Component: ComponentType;
}

`)}/**
 * Every generated screen, in the order the prototype presents them.
 *
 * \`isPublic\` and \`persona\` come from the prototype spec and are carried
 * through so guarding a route later is a filter, not an audit.
 */
export const routes${this.t(': RouteRecord[]')} = [
${model.pages
  .map(
    (p) => `  { id: ${JSON.stringify(p.id)}, path: ${JSON.stringify(p.route)}, title: ${JSON.stringify(p.title)}, persona: ${JSON.stringify(p.persona)}, chrome: ${JSON.stringify(p.chrome)}, isPublic: ${p.public}, Component: ${p.component} }`
  )
  .join(',\n')}
];
`;

    /* -- shell ---------------------------------------------------------- */

    const nav = model.navigation || {};
    const primary = (nav.primary || []).map((item) => ({ label: item.label, route: item.route || '/' }));

    files[`src/App.${cx}`] = `import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { routes } from './routes';
import './styles/prototype.css';
import './theme/tokens.css';

const NAV${this.t(': { label: string; route: string }[]')} = ${JSON.stringify(primary, null, 2)};

/**
 * The prototype shell: theme traits on the frame, primary navigation, and one
 * route per generated screen.
 *
 * The \`data-*\` attributes are how the theme reaches the stylesheet. Change
 * them and the whole app restyles — that is the same mechanism the generator's
 * live theme picker uses, kept intact so re-theming stays a one-line change.
 */
export default function App() {
  return (
    <div
      className="pg-frame"
      data-mode="${model.theme.mode}"
      data-hero="${model.theme.traits?.hero || 'minimal'}"
      data-card="${model.theme.traits?.card || 'soft'}"
      data-cta="${model.theme.traits?.cta || 'solid'}"
      data-density="${model.theme.traits?.density || 'regular'}"
      data-layout="${model.theme.traits?.layout || 'dashboard'}"
      data-shell="${model.theme.traits?.shell || 'top'}"
    >
      <div className="pg-app">
        <aside className="pg-sidebar">
          <span className="pg-brand">${model.displayName}</span>
          {routes.map((route) => (
            <NavLink
              key={route.id}
              to={route.path}
              className={({ isActive }) => (isActive ? 'pg-on' : '')}
            >
              {route.title}
            </NavLink>
          ))}
        </aside>

        <main className="pg-canvas">
          <Routes>
            {routes.map((route) => (
              <Route key={route.id} path={route.path} element={<route.Component />} />
            ))}
            <Route path="*" element={<Navigate to={routes[0].path} replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}
`;

    files[`src/main.${cx}`] = `import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';

createRoot(document.getElementById('root')${this.t('!')}).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>
);
`;

    /* -- config, helpers, types ----------------------------------------- */

    // Normalised to the exact shape of NavLink / NavAction. Passing the spec's
    // raw objects through would widen `variant` to `string` and fail the type
    // check on a file nobody would think to look at.
    const navLinks = (nav.header?.items || primary).map((i) => ({
      id: String(i.id || i.label),
      label: String(i.label),
      route: String(i.route || '/')
    }));
    const navActions = (nav.header?.actions || [{ label: 'Get started', variant: 'primary' }]).map((a) => ({
      label: String(a.label),
      variant: a.variant === 'primary' ? 'primary' : 'ghost'
    }));
    const footerLinks = (nav.footer || [])
      .flatMap((group) => group.items || group)
      .map((i) => ({ id: String(i.id || i.label), label: String(i.label), route: String(i.route || '/') }));

    files[`src/data/config.${ext}`] = `${this.tsOnly("import type { NavAction, NavLink } from '../types';\n\n")}/**
 * Copy and navigation lifted straight out of the prototype spec.
 *
 * Everything the generated UI says lives here rather than inside components, so
 * renaming the product or reordering the nav is one edit in one file.
 */
export const APP_NAME = ${JSON.stringify(model.displayName)};

export const NAV_LINKS${this.t(': NavLink[]')} = ${JSON.stringify(navLinks, null, 2)};

export const NAV_ACTIONS${this.t(': NavAction[]')} = ${JSON.stringify(navActions, null, 2)};

export const FOOTER_LINKS${this.t(': NavLink[]')} = ${JSON.stringify(footerLinks, null, 2)};
`;

    files[`src/lib/helpers.${ext}`] = `/** Render \`n\` copies of something — the one thing every skeleton block needs. */
export function times${this.t('<T>')}(n${this.t(': number')}, fn${this.t(': (index: number) => T')})${this.t(': T[]')} {
  return Array.from({ length: Math.max(0, n) }, (_, index) => fn(index));
}

/** Locale-aware money. Change the currency here, not in twenty components. */
export function formatMoney(amount${this.t(': number')}, currency${this.t(': string')} = 'USD')${this.t(': string')} {
  return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(amount);
}

export function titleCase(value${this.t(': string')})${this.t(': string')} {
  return String(value).replace(/\\w\\S*/g, (word) => word[0].toUpperCase() + word.slice(1).toLowerCase());
}
`;

    if (ts) {
      files['src/types.ts'] = `/** Shared shapes for the generated navigation. */
export interface NavLink {
  id: string;
  label: string;
  route: string;
}

export interface NavAction {
  label: string;
  variant?: 'primary' | 'ghost';
}

${model.entities
  .map(
    (entity) => `/** ${entity.name}${entity.sources?.length ? ` — from ${entity.sources.join(', ')}` : ''} */
export interface ${pascal(entity.name)} {
${entity.fields.map((f) => `  ${f.name}${f.optional ? '?' : ''}: ${tsFieldType(f)};`).join('\n')}
}`
  )
  .join('\n\n')}
`;
    }

    /* -- build config ---------------------------------------------------- */

    files['index.html'] = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${model.displayName}</title>
${model.theme.fonts ? `    <link rel="preconnect" href="https://fonts.googleapis.com" />\n    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />\n    <link rel="stylesheet" href="${model.theme.fonts}" />\n` : ''}  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.${cx}"></script>
  </body>
</html>
`;

    files[`vite.config.${ext}`] = `import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { port: ${this.devPort}, open: true }
});
`;

    if (ts) {
      files['tsconfig.json'] = `${JSON.stringify(
        {
          compilerOptions: {
            target: 'ES2022',
            lib: ['ES2022', 'DOM', 'DOM.Iterable'],
            module: 'ESNext',
            moduleResolution: 'bundler',
            jsx: 'react-jsx',
            strict: true,
            noUnusedLocals: false,
            skipLibCheck: true,
            resolveJsonModule: true,
            allowImportingTsExtensions: false,
            isolatedModules: true,
            noEmit: true
          },
          include: ['src']
        },
        null,
        2
      )}\n`;
    }

    return files;
  }

  dependencies() {
    return {
      dependencies: {
        react: '^18.3.1',
        'react-dom': '^18.3.1',
        'react-router-dom': '^6.26.2'
      },
      devDependencies: {
        '@vitejs/plugin-react': '^4.3.1',
        vite: '^5.4.0',
        ...(this.ts
          ? { typescript: '^5.5.4', '@types/react': '^18.3.5', '@types/react-dom': '^18.3.0' }
          : {})
      }
    };
  }

  scripts() {
    return {
      dev: 'vite',
      build: this.ts ? 'tsc --noEmit && vite build' : 'vite build',
      preview: 'vite preview'
    };
  }

  gitignore() {
    return ['dist', '.vite'];
  }

  readmeNotes() {
    return [
      'React 18 with Vite and React Router. No CSS framework and no component library —',
      'the styling is the prototype stylesheet plus the theme\'s custom properties, so there',
      'is nothing to learn and nothing to fight when you start replacing screens.'
    ].join(' ');
  }
}

/** TS type for a model field. Mirrors `tsType` in ProjectModel. */
function tsFieldType(field) {
  const map = {
    id: 'string',
    string: 'string',
    text: 'string',
    int: 'number',
    float: 'number',
    decimal: 'number',
    boolean: 'boolean',
    datetime: 'string',
    date: 'string',
    json: 'Record<string, unknown>',
    enum: 'string'
  };
  return map[field.type] || 'string';
}

registerTarget(ReactViteTarget);
