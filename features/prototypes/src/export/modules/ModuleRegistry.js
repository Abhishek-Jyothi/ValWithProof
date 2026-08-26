import registry from './module-registry.json' with { type: 'json' };

/**
 * Feature modules.
 *
 * The generator resolves a founder's sentence into canonical feature ids
 * (`booking`, `video-calls`, `payments`, …). A module is the *code* those
 * features imply: pages, components, a service, entities, endpoints, env vars.
 *
 * The mapping is many-to-one on purpose. `payments`, `refunds`, `payouts` and
 * `coupons-discounts` are four features but one payments module, because
 * splitting them would produce four services that all wrap the same gateway.
 *
 * A module is only emitted when the prototype actually contains its features,
 * which is what stops a booking app from shipping a course player. Two modules
 * (`auth`, `admin`) are marked `always` — every product needs a way in and a
 * way to run it.
 */
export class ModuleRegistry {
  constructor(modules = registry) {
    this.modules = modules;
    this.byId = new Map(modules.map((m) => [m.id, m]));
    this.byFeature = new Map();
    for (const module of modules) {
      for (const feature of module.features || []) {
        if (!this.byFeature.has(feature)) this.byFeature.set(feature, []);
        this.byFeature.get(feature).push(module.id);
      }
    }
  }

  ids() {
    return this.modules.map((m) => m.id);
  }

  get(id) {
    return this.byId.get(id) || null;
  }

  /**
   * @param {string[]} features canonical feature ids from `spec.meta.features`
   * @param {object} [options]
   * @param {string[]} [options.only]        restrict to these module ids
   * @param {boolean} [options.includeAlways=true]
   * @returns {Array<object>} modules in registry order, each with `matched`
   */
  resolve(features = [], options = {}) {
    const wanted = new Set(features);
    const only = options.only?.length ? new Set(options.only) : null;
    const includeAlways = options.includeAlways !== false;
    const out = [];

    for (const module of this.modules) {
      if (only && !only.has(module.id)) continue;
      const matched = (module.features || []).filter((f) => wanted.has(f));
      const selected = matched.length > 0 || (includeAlways && module.always);
      if (!selected) continue;
      out.push({
        ...module,
        matched,
        // Why this module is in the zip — surfaced in the README so the founder
        // can see which sentence bought which folder.
        reason: matched.length
          ? `detected feature${matched.length > 1 ? 's' : ''}: ${matched.join(', ')}`
          : 'included in every project'
      });
    }

    return out;
  }

  /** Which module owns a screen id, if any. Used to file pages into folders. */
  moduleForScreen(screenId, resolved) {
    for (const module of resolved) {
      if ((module.screens || []).includes(screenId)) return module.id;
    }
    return null;
  }
}

export const moduleRegistry = new ModuleRegistry();
export { registry as MODULE_MANIFESTS };
