/**
 * The contract a frontend framework has to satisfy to be exportable.
 *
 * Everything upstream of this class — which pages exist, which modules are in,
 * what an entity's columns are, which endpoints back which controller — is
 * already decided in the ProjectModel. A target's only job is syntax: turn that
 * model into files for one framework.
 *
 * Adding Svelte or Solid means writing one subclass and registering it. It does
 * not mean touching the model, the module registry, the backend generator, the
 * zip writer or the server route, which is the whole point of the split.
 *
 * A subclass must provide:
 *   `id`, `label`          identity, used by the API and the UI picker
 *   `files()`              the frontend file map, paths relative to project root
 *   `dependencies()`       `{ dependencies, devDependencies }` for package.json
 *   `scripts()`            npm scripts for the frontend half
 *
 * It may override:
 *   `envPrefix`            how the framework exposes env vars to the browser
 *   `devPort`              dev-server port, for README and CORS defaults
 *   `sourceRoot`           where the frontend source lives
 */
export class FrameworkTarget {
  /** @param {object} model the ProjectModel */
  constructor(model) {
    if (new.target === FrameworkTarget) {
      throw new TypeError('FrameworkTarget is abstract — extend it with a concrete target.');
    }
    this.model = model;
    this.ts = model.typescript;
  }

  /* --------------------------------------------------------- identity */

  static id = 'abstract';
  static label = 'Abstract';

  get id() {
    return this.constructor.id;
  }

  get label() {
    return this.constructor.label;
  }

  /** Vite reads `VITE_`, Next reads `NEXT_PUBLIC_`. Anything else is invisible. */
  get envPrefix() {
    return 'VITE_';
  }

  get devPort() {
    return 5173;
  }

  get sourceRoot() {
    return 'src';
  }

  /* ------------------------------------------------------- extensions */

  /** Extension for plain modules: `ts` or `js`. */
  get ext() {
    return this.ts ? 'ts' : 'js';
  }

  /** Extension for files containing markup. Overridden by the Vue target. */
  get componentExt() {
    return this.ts ? 'tsx' : 'jsx';
  }

  /* ----------------------------------------------------- type helpers */

  /**
   * Emit a type annotation in TypeScript mode and nothing in JavaScript mode.
   * Keeps one template serving both languages instead of two that drift.
   *
   *   `${this.t(': string')}`  ->  ': string'  |  ''
   */
  t(annotation) {
    return this.ts ? annotation : '';
  }

  /** A whole line (interface, type alias) that only exists in TypeScript. */
  tsOnly(block) {
    return this.ts ? block : '';
  }

  /* ------------------------------------------------------- overrides */

  /** @returns {Record<string, string>} path -> contents */
  files() {
    throw new Error(`${this.id}: files() not implemented.`);
  }

  /** @returns {{dependencies: object, devDependencies: object}} */
  dependencies() {
    throw new Error(`${this.id}: dependencies() not implemented.`);
  }

  /** @returns {Record<string, string>} npm scripts */
  scripts() {
    throw new Error(`${this.id}: scripts() not implemented.`);
  }

  /** Extra ignore lines this framework needs beyond the shared .gitignore. */
  gitignore() {
    return [];
  }

  /** One-paragraph description of the frontend, for the generated README. */
  readmeNotes() {
    return '';
  }
}

/* ------------------------------------------------------------- registry */

const TARGETS = new Map();

export function registerTarget(TargetClass) {
  TARGETS.set(TargetClass.id, TargetClass);
  return TargetClass;
}

export function getTarget(id) {
  return TARGETS.get(id) || null;
}

export function listTargets() {
  return [...TARGETS.values()].map((T) => ({ id: T.id, label: T.label }));
}
