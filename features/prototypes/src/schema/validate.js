import archetypes from '../screens/archetypes.json' with { type: 'json' };
import themes from '../theme/themes.json' with { type: 'json' };

/**
 * Structural validation without a JSON Schema dependency.
 * Errors mean the spec cannot be rendered. Warnings mean it renders but with
 * placeholder components or dead navigation - useful signal while authoring
 * new templates or rules.
 */
export function validatePrototype(spec, { knownComponents = null } = {}) {
  const errors = [];
  const warnings = [];
  const require = (condition, message) => {
    if (!condition) errors.push(message);
  };

  require(spec && typeof spec === 'object', 'spec must be an object');
  if (errors.length) return { valid: false, errors, warnings };

  require(spec.meta?.buildId, 'meta.buildId is required');
  require(spec.meta?.templateId, 'meta.templateId is required');
  require(Array.isArray(spec.screens) && spec.screens.length > 0, 'at least one screen is required');
  require(spec.theme?.id, 'theme.id is required');
  if (spec.theme?.id && !themes[spec.theme.id]) warnings.push(`unknown theme "${spec.theme.id}"`);

  const ids = new Set();
  const routes = new Set();
  for (const screen of spec.screens || []) {
    if (!screen.id) errors.push('screen without id');
    if (ids.has(screen.id)) errors.push(`duplicate screen id "${screen.id}"`);
    ids.add(screen.id);

    if (!screen.route?.startsWith('/')) errors.push(`screen "${screen.id}" has an invalid route`);
    if (routes.has(screen.route)) warnings.push(`duplicate route "${screen.route}" (${screen.id})`);
    routes.add(screen.route);

    if (!archetypes[screen.shape]) warnings.push(`screen "${screen.id}" uses unknown shape "${screen.shape}"`);
    const regionCount = Object.values(screen.regions || {}).reduce((sum, nodes) => sum + nodes.length, 0);
    if (!regionCount) warnings.push(`screen "${screen.id}" renders no components`);

    for (const [region, nodes] of Object.entries(screen.regions || {})) {
      walk(nodes, (node) => {
        if (!node.type) errors.push(`screen "${screen.id}" region "${region}" has a node without a type`);
        if (knownComponents && node.type && !knownComponents.has(node.type)) {
          warnings.push(`component "${node.type}" on "${screen.id}" will render as a placeholder`);
        }
      });
    }
  }

  for (const item of navItems(spec.navigation)) {
    if (!ids.has(item.id) && item.id !== 'more') warnings.push(`navigation points at missing screen "${item.id}"`);
  }

  for (const flow of spec.flows?.flows || spec.flows || []) {
    for (const step of flow.steps || []) {
      if (!ids.has(step.screen)) errors.push(`flow "${flow.id}" references missing screen "${step.screen}"`);
    }
  }

  return { valid: errors.length === 0, errors, warnings };
}

function walk(nodes, visit) {
  for (const node of nodes || []) {
    visit(node);
    if (node.children) walk(node.children, visit);
  }
}

function navItems(navigation = {}) {
  const items = [
    ...(navigation.header?.items || []),
    ...(navigation.primary || []),
    ...(navigation.secondary || []),
    ...(navigation.admin || []),
    ...(navigation.footer || []),
    ...(navigation.mobile?.items || [])
  ];
  for (const group of navigation.sidebar || []) items.push(...(group.items || []));
  return items;
}
