import themes from './themes.json' with { type: 'json' };
import { deepMerge } from '../core/utils.js';

const DEVICE = {
  desktop: { width: 1280, contentMax: 1160, columns: 12, navStyle: 'sidebar', typeScale: 1 },
  tablet: { width: 834, contentMax: 780, columns: 8, navStyle: 'sidebar', typeScale: 0.98 },
  mobile: { width: 390, contentMax: 358, columns: 4, navStyle: 'bottom-tabs', typeScale: 0.94 }
};

/**
 * Themes are pure token sets. The React and HTML renderers both consume the
 * same CSS custom properties, so swapping a theme never touches component code.
 */
export class ThemeEngine {
  constructor(extraThemes = {}) {
    this.themes = { ...themes, ...extraThemes };
  }

  ids() {
    return Object.keys(this.themes);
  }

  resolve(id, overrides = {}) {
    const base = this.themes[id] || this.themes.startup;
    const theme = deepMerge(base, overrides);
    return {
      id: this.themes[id] ? id : 'startup',
      label: theme.label,
      mode: theme.mode,
      tokens: { color: theme.color, type: theme.type, shape: theme.shape, space: theme.space },
      devices: DEVICE,
      cssVariables: this.toCssVariables(theme)
    };
  }

  toCssVariables(theme) {
    const vars = {};
    for (const [group, values] of Object.entries({ color: theme.color, shape: theme.shape, space: theme.space })) {
      for (const [key, value] of Object.entries(values || {})) {
        vars[`--pg-${group}-${this.#kebab(key)}`] = String(value);
      }
    }
    vars['--pg-font-display'] = theme.type.display;
    vars['--pg-font-body'] = theme.type.body;
    vars['--pg-font-mono'] = theme.type.mono;
    vars['--pg-type-scale'] = String(theme.type.scale ?? 1);
    return vars;
  }

  /** Ready-to-inject stylesheet block, used by the HTML export renderer. */
  toCssBlock(theme, selector = ':root') {
    const vars = theme.cssVariables || this.toCssVariables(theme);
    const body = Object.entries(vars)
      .map(([key, value]) => `  ${key}: ${value};`)
      .join('\n');
    return `${selector} {\n${body}\n}`;
  }

  #kebab(value) {
    return value.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
  }
}

export const themeEngine = new ThemeEngine();
