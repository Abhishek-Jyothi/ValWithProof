/**
 * Builds the site map from the generated screens.
 * Structure is derived, never authored: public screens, the authenticated app
 * grouped by navigation surface, and the operator area.
 */
export class SitemapGenerator {
  constructor({ screens, navigation, template }) {
    this.screens = screens;
    this.navigation = navigation;
    this.template = template;
  }

  generate() {
    const node = (screen) => ({ id: screen.id, label: screen.title, route: screen.route, shape: screen.shape, persona: screen.persona });
    const pick = (predicate) => this.screens.filter(predicate).map(node);

    const tree = [
      {
        id: 'public',
        label: 'Public site',
        children: pick((s) => s.public)
      },
      {
        id: 'auth',
        label: 'Access',
        children: pick((s) => s.chrome === 'bare')
      },
      {
        id: 'app',
        label: 'Application',
        children: pick((s) => !s.public && s.chrome !== 'bare' && s.persona !== 'internal')
      },
      {
        id: 'operations',
        label: 'Operations',
        children: pick((s) => s.persona === 'internal')
      }
    ].filter((section) => section.children.length);

    return {
      tree,
      routes: this.screens.map((s) => ({ route: s.route, screen: s.id, public: Boolean(s.public), persona: s.persona })),
      counts: {
        total: this.screens.length,
        public: this.screens.filter((s) => s.public).length,
        operator: this.screens.filter((s) => s.persona === 'internal').length
      },
      edges: this.#edges()
    };
  }

  /** Navigation edges, useful for rendering the map as a graph. */
  #edges() {
    const edges = [];
    const push = (from, to, kind) => {
      if (from && to && from !== to) edges.push({ from, to, kind });
    };
    for (const item of this.navigation.primary || []) push('dashboard', item.id, 'primary-nav');
    for (const group of this.navigation.sidebar || []) for (const item of group.items) push('dashboard', item.id, 'sidebar');
    for (const item of this.navigation.header?.items || []) push('landing', item.id, 'header');
    return edges;
  }
}
