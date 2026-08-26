import { resolveComponent } from '../../renderers/aliases.js';
import { moduleRegistry } from '../modules/ModuleRegistry.js';
import { hash, slug, titleCase, plural as pluralise, unionBy } from '../../core/utils.js';
import fieldRules from './entity-fields.json' with { type: 'json' };

/**
 * The intermediate representation every framework target compiles from.
 *
 * The point of this file is that it contains *all* the decisions and *none* of
 * the syntax. Which pages exist, which modules are in, what an entity's columns
 * are, which endpoints back which controller — all resolved here, once, in a
 * form that has no idea whether it is about to become JSX, a Vue SFC or an
 * Express router.
 *
 * That is the abstraction layer the export engine needs: a new framework is a
 * new `FrameworkTarget` reading this object, not a second copy of the logic.
 *
 * Deterministic like the rest of the engine — no dates, no randomness, sorted
 * iteration order — so the same prototype exports a byte-identical zip.
 */

const RESERVED = new Set(['new', 'class', 'function', 'default', 'delete', 'export', 'import']);

/* ------------------------------------------------------------------ names */

export function pascal(value) {
  return String(value)
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
}

export function camel(value) {
  const p = pascal(value);
  const c = p.charAt(0).toLowerCase() + p.slice(1);
  return RESERVED.has(c) ? `${c}Item` : c;
}

export function kebab(value) {
  return slug(value) || 'item';
}

/** `MedicalRecord` -> `medical-records`, the shape a URL segment wants. */
export function resourcePath(name) {
  const parts = kebab(name.replace(/([a-z0-9])([A-Z])/g, '$1-$2')).split('-');
  parts[parts.length - 1] = pluralise(parts[parts.length - 1]);
  return parts.join('-');
}

export function constantCase(value) {
  return String(value)
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .toUpperCase()
    .replace(/^_+|_+$/g, '');
}

/* --------------------------------------------------------------- entities */

const TS_TYPES = {
  id: 'string', string: 'string', text: 'string', int: 'number', float: 'number',
  money: 'number', bool: 'boolean', datetime: 'string', json: 'Record<string, unknown>',
  ref: 'string', enum: 'string'
};

const PRISMA_TYPES = {
  id: 'String', string: 'String', text: 'String', int: 'Int', float: 'Float',
  money: 'Decimal', bool: 'Boolean', datetime: 'DateTime', json: 'Json',
  ref: 'String', enum: 'String'
};

/** TypeScript type for a field, widening enums into a union of literals. */
export function tsType(field) {
  if (field.type === 'enum' && field.values?.length) {
    return field.values.map((v) => `'${v}'`).join(' | ');
  }
  return TS_TYPES[field.type] || 'string';
}

export function prismaType(field) {
  return PRISMA_TYPES[field.type] || 'String';
}

/**
 * Give an entity its columns.
 *
 * The feature map emits entity *names* (`Booking`, `Payment`) and the
 * intelligence layer sometimes attaches fields. Neither covers everything, so
 * three sources are merged in confidence order: fields the spec already has,
 * an explicit shape from `entity-fields.json`, then a name-based heuristic.
 * Only if all three miss does the fallback shape apply.
 */
function resolveFields(name, specFields = []) {
  const base = fieldRules.base.map((f) => ({ ...f }));
  const explicit = fieldRules.entities[name];

  let body;
  let source;
  if (explicit) {
    body = explicit.map((f) => ({ ...f }));
    source = 'known-shape';
  } else {
    const rule = fieldRules.heuristics.find((h) => new RegExp(h.match).test(name));
    if (rule) {
      body = rule.fields.map((f) => ({ ...f }));
      source = `heuristic:${rule.match}`;
    } else {
      body = fieldRules.fallback.map((f) => ({ ...f }));
      source = 'fallback';
    }
  }

  // Fields the intelligence layer retrieved from comparable products win over
  // nothing, but never overwrite a known shape's own definition of a column.
  const known = new Set([...base, ...body].map((f) => f.name));
  const fromSpec = [];
  for (const field of specFields) {
    const fieldName = camel(field.name || field);
    if (!fieldName || known.has(fieldName)) continue;
    known.add(fieldName);
    fromSpec.push({
      name: fieldName,
      type: normaliseSpecType(field.type),
      optional: true,
      origin: 'evidence'
    });
  }

  return { fields: [...base, ...body, ...fromSpec], source };
}

function normaliseSpecType(type) {
  const t = String(type || '').toLowerCase();
  if (/(int|count|number|qty|quantity)/.test(t)) return 'int';
  if (/(decimal|amount|price|money|float)/.test(t)) return 'money';
  if (/(bool|flag)/.test(t)) return 'bool';
  if (/(date|time|at$)/.test(t)) return 'datetime';
  if (/(json|object|array)/.test(t)) return 'json';
  if (/(text|description|body)/.test(t)) return 'text';
  return 'string';
}

const SUBORDINATE = /(Item|Line|Event|Snapshot|Preference|Session|Action|Rule|Attempt|Membership|Permission|Code|Token)$/;

function buildEntities(spec, modules) {
  const wanted = new Map();

  const remember = (name, source, fields = []) => {
    const clean = pascal(name);
    if (!clean) return;
    const existing = wanted.get(clean);
    if (existing) {
      existing.sources.add(source);
      existing.specFields.push(...fields);
      return;
    }
    wanted.set(clean, { name: clean, sources: new Set([source]), specFields: [...fields] });
  };

  // Entities the generator named, in either of the two shapes it emits.
  for (const entity of spec.entities || []) {
    if (typeof entity === 'string') remember(entity, 'prototype');
    else if (entity?.id || entity?.label) remember(entity.id || entity.label, entity.origin || 'prototype', entity.fields || []);
  }
  // Entities the selected modules need whether or not the template named them.
  for (const module of modules) {
    for (const entity of module.entities || []) remember(entity, `module:${module.id}`);
  }

  const entities = [...wanted.values()]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(({ name, sources, specFields }) => {
      const { fields, source } = resolveFields(name, specFields);
      const owner = modules.find((m) => (m.entities || []).includes(name));
      return {
        name,
        plural: pluralise(camel(name)),
        // A module may already expose the entity under a name of its own
        // (`MedicalRecord` is `/records` in the clinical module). Honour that,
        // or two controllers end up serving the same table.
        resource: owner?.resources?.[name] || resourcePath(name),
        table: constantCase(name).toLowerCase(),
        module: owner?.id || 'core',
        // Subordinate records (join rows, audit trails, preference bags) get a
        // model but no REST surface. A starter project with a CRUD controller
        // for `OrderItem` is noise the founder has to delete.
        subordinate: SUBORDINATE.test(name),
        fieldSource: source,
        sources: [...sources].sort(),
        fields
      };
    });

  // A `ref` to an entity that did not make the cut would be a broken foreign
  // key in the Prisma schema, so demote it to a plain id column.
  const present = new Set(entities.map((e) => e.name));
  for (const entity of entities) {
    for (const field of entity.fields) {
      if (field.type === 'ref' && !present.has(field.ref)) {
        field.type = 'string';
        field.danglingRef = field.ref;
        delete field.ref;
      }
    }
  }

  return entities;
}

/* ------------------------------------------------------------------ pages */

/** Resolve a spec node through the alias table into `{ primitive, props }`. */
function compileNode(node, index, prefix) {
  const { primitive, variantProps } = resolveComponent(node.type);
  const props = { ...variantProps, ...(node.props || {}) };
  return {
    key: node.key || `${prefix}.${index}`,
    source: node.type,
    primitive,
    props,
    injectedBy: node.injectedBy || null,
    children: (node.children || []).map((child, i) => compileNode(child, i, `${prefix}.${index}`))
  };
}

const PAGE_SUFFIX = /page$/i;

function pageComponentName(screenId) {
  const base = pascal(screenId);
  return PAGE_SUFFIX.test(base) ? base : `${base}Page`;
}

function buildPages(spec, modules) {
  return spec.screens.map((screen, order) => {
    const regions = {};
    for (const [region, nodes] of Object.entries(screen.regions || {})) {
      regions[region] = (nodes || []).map((node, i) => compileNode(node, i, `${screen.id}.${region}`));
    }
    const moduleId = moduleRegistry.moduleForScreen(screen.id, modules);
    const usedPrimitives = new Set();
    for (const nodes of Object.values(regions)) {
      const walk = (list) => list.forEach((n) => { usedPrimitives.add(n.primitive); walk(n.children); });
      walk(nodes);
    }

    return {
      id: screen.id,
      title: screen.title,
      route: screen.route,
      shape: screen.shape,
      chrome: screen.chrome || 'app',
      persona: screen.persona || 'all',
      nav: screen.nav || 'none',
      public: Boolean(screen.public),
      device: screen.device || 'all',
      order,
      module: moduleId,
      goal: screen.meta?.goal || '',
      origin: screen.meta?.origin || 'template',
      component: pageComponentName(screen.id),
      file: kebab(screen.id),
      regionOrder: screen.regionOrder || Object.keys(regions),
      mobileOrder: screen.mobileOrder || screen.regionOrder || Object.keys(regions),
      regions,
      primitives: [...usedPrimitives].sort()
    };
  });
}

/* -------------------------------------------------------------- endpoints */

const CONTROLLER_OVERRIDES = { auth: 'auth', webhooks: 'webhooks', admin: 'admin' };

function controllerFor(path) {
  const segment = String(path).replace(/^\//, '').split('/')[0] || 'root';
  return CONTROLLER_OVERRIDES[segment] || camel(segment);
}

/** `/bookings/:id/confirm` -> a unique, readable handler name. */
function actionFromPath(method, path) {
  const parts = String(path).replace(/^\//, '').split('/').filter(Boolean);
  const tail = parts.slice(1).filter((p) => !p.startsWith(':'));
  const verb = { GET: 'list', POST: 'create', PUT: 'replace', PATCH: 'update', DELETE: 'remove' }[method] || 'handle';
  const hasParam = parts.some((p) => p.startsWith(':'));
  if (tail.length) return camel(`${verb}-${tail.join('-')}`);
  if (hasParam && method === 'GET') return 'get';
  return verb;
}

function buildEndpoints(spec, modules, entities) {
  const seen = new Set();
  const endpoints = [];

  const push = (endpoint) => {
    const fingerprint = `${endpoint.method} ${endpoint.path}`;
    if (seen.has(fingerprint)) return;
    seen.add(fingerprint);
    endpoints.push(endpoint);
  };

  // 1. Module endpoints — hand-written, so they carry real action names.
  for (const module of modules) {
    for (const api of module.api || []) {
      push({
        method: api.method,
        path: api.path,
        action: api.action,
        auth: api.auth || 'user',
        summary: api.summary || '',
        module: module.id,
        controller: controllerFor(api.path),
        service: module.service?.name || null,
        origin: 'module'
      });
    }
  }

  // 2. Endpoints the intelligence layer retrieved from comparable products.
  //    Kept because they are evidence, dropped into the same controllers.
  for (const api of spec.blueprint?.apis || []) {
    const method = (api.payload?.method || 'GET').toUpperCase();
    const path = api.payload?.path?.replace(/^\/api/, '') || '';
    if (!path) continue;
    push({
      method,
      path,
      action: actionFromPath(method, path),
      auth: api.payload?.auth === 'public' ? 'public' : api.payload?.auth || 'user',
      summary: api.label || '',
      module: null,
      controller: controllerFor(path),
      service: null,
      origin: 'evidence',
      confidence: api.confidence
    });
  }

  // 3. CRUD for the entities a selected module owns and nothing else covers.
  //    Entities that came from the template alone still get a Prisma model —
  //    they just do not get a controller invented for them, because the module
  //    that would justify the endpoints is not in this build.
  const covered = new Set(endpoints.map((e) => e.controller));
  for (const entity of entities) {
    if (entity.subordinate) continue;
    if (entity.module === 'core') continue;
    if (!modules.some((m) => m.id === entity.module)) continue;
    const resource = entity.resource;
    const controller = camel(resource);
    if (covered.has(controller)) continue;
    covered.add(controller);
    const base = `/${resource}`;
    push({ method: 'GET', path: base, action: 'list', auth: 'user', summary: `List ${entity.name} records`, module: entity.module, controller, service: null, origin: 'entity-crud', entity: entity.name });
    push({ method: 'POST', path: base, action: 'create', auth: 'user', summary: `Create a ${entity.name}`, module: entity.module, controller, service: null, origin: 'entity-crud', entity: entity.name });
    push({ method: 'GET', path: `${base}/:id`, action: 'get', auth: 'user', summary: `Read one ${entity.name}`, module: entity.module, controller, service: null, origin: 'entity-crud', entity: entity.name });
    push({ method: 'PATCH', path: `${base}/:id`, action: 'update', auth: 'user', summary: `Update a ${entity.name}`, module: entity.module, controller, service: null, origin: 'entity-crud', entity: entity.name });
    push({ method: 'DELETE', path: `${base}/:id`, action: 'remove', auth: 'admin', summary: `Delete a ${entity.name}`, module: entity.module, controller, service: null, origin: 'entity-crud', entity: entity.name });
  }

  // De-duplicate handler names inside a controller: two endpoints landing on
  // `list` would silently shadow each other in the generated router.
  const perController = new Map();
  for (const endpoint of endpoints) {
    if (!perController.has(endpoint.controller)) perController.set(endpoint.controller, new Set());
    const used = perController.get(endpoint.controller);
    let name = endpoint.action;
    let n = 2;
    while (used.has(name)) name = `${endpoint.action}${n++}`;
    used.add(name);
    endpoint.action = name;
  }

  return endpoints.sort((a, b) => a.controller.localeCompare(b.controller) || a.path.localeCompare(b.path) || a.method.localeCompare(b.method));
}

function groupControllers(endpoints, entities) {
  const map = new Map();
  for (const endpoint of endpoints) {
    if (!map.has(endpoint.controller)) {
      map.set(endpoint.controller, {
        name: endpoint.controller,
        className: `${pascal(endpoint.controller)}Controller`,
        file: kebab(endpoint.controller),
        module: endpoint.module,
        entity: null,
        endpoints: []
      });
    }
    const controller = map.get(endpoint.controller);
    controller.endpoints.push(endpoint);
    if (!controller.entity && endpoint.entity) controller.entity = endpoint.entity;
    if (!controller.module && endpoint.module) controller.module = endpoint.module;
  }

  // Attach an entity to controllers that clearly own one, so the generated
  // handler can use the real Prisma model instead of a stub.
  for (const controller of map.values()) {
    if (controller.entity) continue;
    const singular = pascal(controller.name.replace(/s$/, ''));
    const match = entities.find((e) => e.name === singular || e.plural === controller.name);
    if (match) controller.entity = match.name;
  }

  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/* ------------------------------------------------------------------- env */

function buildEnv(modules, project) {
  const env = [
    { key: 'NODE_ENV', value: 'development', comment: 'development | production | test', scope: 'backend' },
    { key: 'PORT', value: '4000', comment: 'Port the API listens on', scope: 'backend' },
    { key: 'DATABASE_URL', value: `postgresql://postgres:postgres@localhost:5432/${project.name}?schema=public`, comment: 'Prisma connection string', scope: 'backend' },
    { key: 'CORS_ORIGIN', value: 'http://localhost:5173', comment: 'Comma-separated list of allowed origins', scope: 'backend' },
    { key: 'LOG_LEVEL', value: 'info', comment: 'error | warn | info | debug', scope: 'backend' },
    { key: 'RATE_LIMIT_PER_MINUTE', value: '120', comment: 'Per-IP request budget', scope: 'backend' },
    { key: 'API_URL', value: 'http://localhost:4000/api', comment: 'Where the frontend sends requests', scope: 'frontend' },
    { key: 'APP_NAME', value: project.displayName, comment: 'Shown in the UI and in emails', scope: 'frontend' }
  ];

  for (const module of modules) {
    for (const entry of module.integration?.env || []) {
      env.push({
        ...entry,
        scope: entry.key.startsWith('VITE_') || entry.key.startsWith('NEXT_PUBLIC_') ? 'frontend' : 'backend',
        module: module.id
      });
    }
  }

  return unionBy(env, 'key');
}

/* ----------------------------------------------------------------- build */

/**
 * @param {object} spec  a PrototypeSpec or the full-pipeline artifact
 * @param {object} [options]
 * @param {'react'|'next'|'vue'} [options.framework='react']
 * @param {'ts'|'js'} [options.language='ts']
 * @param {string[]} [options.modules]  export only these module ids
 * @returns {object} the project IR
 */
export function buildProjectModel(spec, options = {}) {
  const framework = options.framework || 'react';
  const language = options.language === 'js' ? 'js' : 'ts';
  const displayName = spec.meta.productName || 'Prototype';
  const name = kebab(displayName) || 'prototype-app';

  const features = spec.meta.features || [];
  const modules = moduleRegistry.resolve(features, { only: options.modules });

  const entities = buildEntities(spec, modules);
  const pages = buildPages(spec, modules);
  const endpoints = buildEndpoints(spec, modules, entities);
  const controllers = groupControllers(endpoints, entities);

  const services = modules
    .filter((m) => m.service)
    .map((m) => ({ ...m.service, module: m.id, file: `${camel(m.service.name)}` }));

  const integrations = modules
    .filter((m) => m.integration)
    .map((m) => ({ ...m.integration, module: m.id, file: `${camel(m.integration.name)}` }));

  const project = { name, displayName };
  const env = buildEnv(modules, project);

  const dependencies = { frontend: {}, backend: {} };
  for (const module of modules) {
    Object.assign(dependencies.frontend, module.dependencies?.frontend || {});
    Object.assign(dependencies.backend, module.dependencies?.backend || {});
    if (module.integration?.package) {
      dependencies.backend[module.integration.package] = module.integration.packageVersion || 'latest';
    }
  }

  const primitives = [...new Set(pages.flatMap((p) => p.primitives))].sort();

  const model = {
    schema: 'valwithproof/project-model@1',
    name,
    displayName,
    description: describe(spec),
    framework,
    language,
    typescript: language === 'ts',

    prototype: {
      buildId: spec.buildId || spec.meta.buildId,
      templateId: spec.meta.templateId,
      templateLabel: spec.meta.templateLabel || spec.meta.templateId,
      industry: spec.meta.industry,
      businessModel: spec.meta.businessModel,
      platform: spec.meta.platform || [],
      idea: spec.meta.generatedFrom?.idea || ''
    },

    theme: spec.theme,
    navigation: spec.navigation,
    personas: spec.meta.personas || [],
    features,
    flows: spec.flows?.flows || spec.flows || [],

    modules,
    pages,
    entities,
    endpoints,
    controllers,
    services,
    integrations,
    env,
    dependencies,
    primitives,

    stats: {
      modules: modules.length,
      pages: pages.length,
      entities: entities.length,
      endpoints: endpoints.length,
      controllers: controllers.length,
      services: services.length,
      integrations: integrations.length,
      primitives: primitives.length
    }
  };

  // Bound to everything that can change the emitted files, so a changed
  // prototype is a changed export id and caches never serve a stale zip.
  model.exportId = hash({
    build: model.prototype.buildId,
    framework,
    language,
    modules: modules.map((m) => m.id),
    pages: pages.map((p) => p.id),
    entities: entities.map((e) => `${e.name}:${e.fields.map((f) => f.name).join(',')}`),
    endpoints: endpoints.map((e) => `${e.method} ${e.path}`)
  });

  return model;
}

function describe(spec) {
  const idea = spec.meta.generatedFrom?.idea;
  if (idea) return String(idea).replace(/\s+/g, ' ').trim();
  const label = spec.meta.templateLabel || titleCase(spec.meta.templateId || 'app');
  return `A ${label} generated by ValWithProof.`;
}
