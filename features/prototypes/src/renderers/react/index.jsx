import React, { useMemo, useState } from 'react';
import * as Primitives from './components/primitives.jsx';
import { resolveComponent } from '../aliases.js';
import { BASE_CSS } from '../styles.js';

/**
 * Rendering Engine (React).
 *
 * `spec -> React tree`. There is no per-template code: a screen is a list of
 * regions, a region is a list of nodes, and a node is `{ type, props, children }`
 * looked up in the registry. Unknown types degrade to a labelled placeholder
 * rather than throwing, so a half-authored template still previews.
 */

export const REGISTRY = { ...Primitives };

/** Register or override a component at runtime. */
export function registerComponent(name, component) {
  REGISTRY[name] = component;
}

export function Node({ node, spec }) {
  const { primitive, variantProps } = resolveComponent(node.type);
  const Component = REGISTRY[primitive] || Primitives.Placeholder;
  const children = (node.children || []).map((child) => <Node key={child.key || child.type} node={child} spec={spec} />);

  const props = { ...variantProps, ...(node.props || {}) };
  if (primitive === 'Nav') props.nav = spec.navigation.header;
  if (primitive === 'Footer') props.nav = spec.navigation.footer;
  if (primitive === 'Nav' || primitive === 'Footer' || primitive === 'AuthCard') props.brand = props.brand || spec.meta.productName;

  return <Component {...props}>{children.length ? children : undefined}</Component>;
}

export function Screen({ screen, spec, device = 'desktop' }) {
  const order = device === 'mobile' ? screen.mobileOrder : screen.regionOrder;
  const regions = (order || Object.keys(screen.regions)).filter((region) => screen.regions[region]);
  const showSidebar = screen.chrome === 'app' && device !== 'mobile';
  // On desktop, `aside` sits beside `main` instead of stacking under it.
  const pairAside = device !== 'mobile' && regions.includes('main') && regions.includes('aside');
  const asideFirst = pairAside && regions.indexOf('aside') < regions.indexOf('main');

  const block = (region) => (
    <div key={region} className={`pg-region pg-region-${region}`}>
      {screen.regions[region].map((node) => <Node key={node.key} node={node} spec={spec} />)}
    </div>
  );

  return (
    <div className={`pg-screen pg-chrome-${screen.chrome}${showSidebar ? ' pg-has-sidebar' : ''}`}>
      {showSidebar ? <Sidebar spec={spec} activeId={screen.id} /> : null}
      <div className="pg-canvas">
        {regions
          .filter((region) => !(pairAside && region === 'aside'))
          .map((region) =>
            pairAside && region === 'main' ? (
              <div key="cols" className={`pg-cols${asideFirst ? ' pg-cols-left' : ''}`}>{block('main')}{block('aside')}</div>
            ) : (
              block(region)
            )
          )}
      </div>
      {screen.chrome === 'app' && device === 'mobile' ? <TabBar spec={spec} activeId={screen.id} /> : null}
    </div>
  );
}

function Sidebar({ spec, activeId }) {
  return (
    <aside className="pg-sidebar">
      <span className="pg-brand">{spec.meta.productName}</span>
      {(spec.navigation.primary || []).map((item) => (
        <a key={item.id} className={item.id === activeId ? 'pg-on' : ''}>{item.label}</a>
      ))}
      {(spec.navigation.sidebar || []).map((group) => (
        <React.Fragment key={group.persona}>
          <small className="pg-navgroup">{group.label}</small>
          {group.items.map((item) => <a key={item.id} className={item.id === activeId ? 'pg-on' : ''}>{item.label}</a>)}
        </React.Fragment>
      ))}
    </aside>
  );
}

function TabBar({ spec, activeId }) {
  return (
    <nav className="pg-tabbar">
      {(spec.navigation.mobile?.items || []).map((item) => (
        <span key={item.id} className={item.id === activeId ? 'pg-on' : ''}>{item.label}</span>
      ))}
    </nav>
  );
}

/**
 * Full preview shell: screen switcher, device toggle and the decision trace.
 * Drop `<PrototypePreview spec={spec} />` into any React app.
 */
export default function PrototypePreview({ spec, initialScreen = null, showExplorer = true }) {
  const [screenId, setScreenId] = useState(initialScreen || spec.screens[0]?.id);
  const [device, setDevice] = useState(spec.meta.device === 'mobile' ? 'mobile' : 'desktop');

  const screen = useMemo(() => spec.screens.find((s) => s.id === screenId) || spec.screens[0], [spec, screenId]);
  const styleVars = spec.theme.cssVariables;

  return (
    <div className="pg-shell" style={showExplorer ? undefined : { gridTemplateColumns: '1fr' }}>
      <style>{BASE_CSS}</style>
      {showExplorer ? (
        <nav className="pg-explorer">
          <h1>{spec.meta.productName}</h1>
          <p>{spec.meta.templateLabel} · {spec.screens.length} screens · theme {spec.theme.id}</p>
          <h2>Screens</h2>
          {spec.screens.map((item) => (
            <a key={item.id} className={item.id === screen.id ? 'pg-active' : ''} onClick={() => setScreenId(item.id)}>{item.title}</a>
          ))}
          <h2>User flows</h2>
          {(spec.flows.flows || []).map((flow) => (
            <div key={flow.id}>
              <strong>{flow.label}</strong>
              <div className="pg-flow">{flow.steps.map((step) => <span key={step.screen} onClick={() => setScreenId(step.screen)}>{step.label}</span>)}</div>
            </div>
          ))}
        </nav>
      ) : null}

      <main className="pg-stage">
        <div className="pg-stagebar">
          <h2>{screen.title}</h2>
          <small>{screen.route} · {screen.shape} · {screen.persona}</small>
          <div className="pg-toggle">
            {['desktop', 'mobile'].map((mode) => (
              <button key={mode} className={device === mode ? 'pg-on' : ''} onClick={() => setDevice(mode)}>
                {mode === 'desktop' ? 'Desktop' : 'Mobile'}
              </button>
            ))}
          </div>
        </div>

        <div className={`pg-frame${device === 'mobile' ? ' pg-mobile' : ''}`} style={styleVars}>
          <Screen screen={screen} spec={spec} device={device} />
        </div>

        <div className="pg-meta">
          <strong>Why this screen:</strong> {screen.meta.goal}<br />
          <strong>Built from:</strong> <code>{(screen.meta.sources || []).join(', ') || 'template'}</code>
          {screen.meta.injections?.length ? <><br /><strong>Injected:</strong> <code>{screen.meta.injections.join(' | ')}</code></> : null}
        </div>
      </main>
    </div>
  );
}
