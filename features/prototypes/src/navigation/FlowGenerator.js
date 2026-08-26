import { unionBy } from '../core/utils.js';

/**
 * The User Flow Engine.
 *
 * Flows come from three places: the template (canonical journeys), the rules
 * (feature-specific journeys) and the feature map (micro-steps). Steps that
 * point at screens the prototype does not contain are dropped rather than
 * rendered as dead ends, and the drop is recorded for the trace.
 */
export class FlowGenerator {
  constructor({ screens, template, blueprint, context }) {
    this.byId = new Map(screens.map((s) => [s.id, s]));
    this.template = template;
    this.blueprint = blueprint;
    this.context = context;
  }

  generate() {
    const candidates = unionBy([...(this.blueprint.flows || []), ...(this.template.flows || [])], 'id');
    const flows = [];
    const dropped = [];

    for (const flow of candidates) {
      const steps = [];
      for (const stepId of flow.steps || []) {
        const screen = this.byId.get(stepId);
        if (!screen) {
          dropped.push({ flow: flow.id, step: stepId });
          continue;
        }
        steps.push({ screen: screen.id, label: screen.title, route: screen.route });
      }
      if (steps.length < 2) continue;
      flows.push({
        id: flow.id,
        label: flow.label || flow.id,
        persona: flow.persona || 'all',
        source: flow.source || `template:${this.template.id}`,
        steps,
        entry: steps[0].screen,
        exit: steps[steps.length - 1].screen
      });
    }

    return { flows, dropped, primary: flows[0]?.id || null };
  }
}
