import { unionBy } from '../core/utils.js';

const MOBILE_TAB_LIMIT = 5;

/**
 * Turns the generated screen list into navigation surfaces.
 * Nothing here is hand-written per template: order comes from the template's
 * navigation groups first, then from screen `order`.
 */
export class NavigationGenerator {
  constructor({ screens, template, blueprint, context, vocab }) {
    this.screens = screens;
    this.template = template;
    this.blueprint = blueprint;
    this.context = context;
    this.vocab = vocab;
    this.byId = new Map(screens.map((s) => [s.id, s]));
  }

  generate() {
    const groups = {
      public: this.#group('public'),
      primary: this.#group('primary'),
      secondary: this.#group('secondary'),
      sidebar: this.#group('sidebar'),
      admin: this.#group('admin')
    };

    const footer = (this.template.navigation?.footer || ['landing', 'help'])
      .filter((id) => this.byId.has(id))
      .map((id) => this.#item(this.byId.get(id)));

    return {
      header: { brand: this.context.productName, items: groups.public, actions: this.#headerActions() },
      primary: groups.primary,
      secondary: groups.secondary,
      sidebar: this.#sidebarByPersona(groups.sidebar),
      admin: groups.admin,
      footer,
      mobile: this.#mobileTabs(groups.primary, groups.secondary),
      personaSwitcher: this.#personaSwitcher()
    };
  }

  #group(name) {
    const ordered = this.template.navigation?.[name] || [];
    const explicit = ordered.filter((id) => this.byId.has(id)).map((id) => this.#item(this.byId.get(id), name));

    const fromScreens = this.screens
      .filter((screen) => screen.nav === name && !ordered.includes(screen.id))
      .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id))
      .map((screen) => this.#item(screen, name));

    const fromRules = (this.blueprint.navItems || [])
      .filter((item) => item.group === name && this.byId.has(item.screen))
      .map((item) => ({ ...this.#item(this.byId.get(item.screen), name), label: item.label || this.byId.get(item.screen).title, persona: item.persona }));

    return unionBy([...explicit, ...fromScreens, ...fromRules], 'id');
  }

  #item(screen, group = null) {
    return {
      id: screen.id,
      label: screen.title,
      route: screen.route,
      icon: this.#icon(screen),
      persona: screen.persona || 'all',
      group,
      public: Boolean(screen.public)
    };
  }

  /** Icon names are semantic, so any icon set can be swapped in by the renderer. */
  #icon(screen) {
    const map = {
      dashboard: 'gauge',
      search: 'search',
      browse: 'grid',
      messages: 'message',
      notifications: 'bell',
      settings: 'settings',
      profile: 'user',
      orders: 'receipt',
      calendar: 'calendar',
      map: 'map',
      analytics: 'chart',
      admin: 'shield',
      help: 'life-buoy',
      cart: 'cart',
      wallet: 'wallet'
    };
    return map[screen.id] || map[screen.shape] || 'circle';
  }

  #headerActions() {
    const actions = [];
    if (this.byId.has('login')) actions.push({ label: 'Sign in', route: '/login', variant: 'ghost' });
    const cta = this.vocab.primaryCta || 'Get started';
    actions.push({ label: cta, route: this.byId.has('signup') ? '/signup' : this.#mainRoute(), variant: 'primary' });
    return actions;
  }

  #mainRoute() {
    const main = this.byId.get(this.template.mainScreen) || this.byId.get('dashboard');
    return main?.route || '/app';
  }

  #sidebarByPersona(items) {
    const buckets = { all: [], provider: [], internal: [], organisation: [], consumer: [] };
    for (const item of items) (buckets[item.persona] || buckets.all).push(item);
    return Object.entries(buckets)
      .filter(([, list]) => list.length)
      .map(([persona, list]) => ({
        persona,
        label: persona === 'all' ? 'Workspace' : `${this.#personaLabel(persona)} tools`,
        items: list
      }));
  }

  #personaLabel(role) {
    const persona = this.context.personas.find((p) => p.role === role);
    if (persona) return persona.label;
    if (role === 'provider') return this.vocab.provider;
    if (role === 'internal') return 'Operations';
    if (role === 'organisation') return 'Team';
    return this.vocab.consumer;
  }

  /**
   * Mobile gets at most five tabs; anything else moves into a More sheet.
   * This is the only place the mobile/desktop difference is decided.
   */
  #mobileTabs(primary, secondary) {
    const tabs = primary.slice(0, MOBILE_TAB_LIMIT - 1);
    const overflow = [...primary.slice(MOBILE_TAB_LIMIT - 1), ...secondary];
    const bar = [...tabs];
    if (overflow.length) bar.push({ id: 'more', label: 'More', icon: 'menu', route: '/app/more', overflow: overflow.map((i) => i.id) });
    return { style: this.context.platform.mobile ? 'bottom-tabs' : 'drawer', items: bar, overflow };
  }

  #personaSwitcher() {
    if (this.context.personas.length < 2) return null;
    return {
      label: 'Viewing as',
      options: this.context.personas.map((persona) => ({
        id: persona.id,
        label: persona.label,
        role: persona.role,
        home: this.#homeFor(persona)
      }))
    };
  }

  #homeFor(persona) {
    const dedicated = this.byId.get(`${persona.role}-dashboard`);
    if (dedicated) return dedicated.route;
    const main = this.byId.get(this.template.mainScreen);
    return persona.role === 'internal' ? this.byId.get('admin')?.route || '/admin' : main?.route || '/app';
  }
}
