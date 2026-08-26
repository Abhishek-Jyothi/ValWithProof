import { get } from '../core/utils.js';

const asArray = (value) => (Array.isArray(value) ? value : value === undefined || value === null ? [] : [value]);
const lower = (value) => String(value).toLowerCase();

/**
 * Operator table. Adding an operator here is the only way to extend the
 * condition language - rule JSON stays declarative and safe to store in a DB.
 */
export const OPERATORS = {
  eq: (actual, expected) => actual === expected,
  neq: (actual, expected) => actual !== expected,
  in: (actual, expected) => asArray(expected).includes(actual),
  notIn: (actual, expected) => !asArray(expected).includes(actual),
  includes: (actual, expected) => asArray(actual).includes(expected),
  includesAny: (actual, expected) => asArray(expected).some((v) => asArray(actual).includes(v)),
  includesAll: (actual, expected) => asArray(expected).every((v) => asArray(actual).includes(v)),
  includesNone: (actual, expected) => !asArray(expected).some((v) => asArray(actual).includes(v)),
  matches: (actual, expected) => lower(actual).includes(lower(expected)),
  matchesAny: (actual, expected) => asArray(expected).some((v) => lower(actual).includes(lower(v))),
  gt: (actual, expected) => Number(actual) > Number(expected),
  gte: (actual, expected) => Number(actual) >= Number(expected),
  lt: (actual, expected) => Number(actual) < Number(expected),
  lte: (actual, expected) => Number(actual) <= Number(expected),
  exists: (actual, expected) => (expected === false ? actual === undefined || actual === null : actual !== undefined && actual !== null),
  truthy: (actual, expected) => (expected === false ? !actual : Boolean(actual)),
  countGte: (actual, expected) => asArray(actual).length >= Number(expected)
};

/**
 * Derived facts. Rules address them by path, e.g. `features` or `industry.key`.
 * Keeping this in one function means a rule author never has to know how the
 * context object is shaped internally.
 */
export function factScope(context) {
  return {
    ...context,
    features: context.featureIds || [],
    featureCount: (context.featureIds || []).length,
    // Only what the founder actually said, ignoring template defaults.
    declaredFeatures: (context.features || []).filter((f) => ['declared', 'inferred'].includes(f.source)).map((f) => f.id),
    declaredFeatureCount: (context.features || []).filter((f) => ['declared', 'inferred'].includes(f.source)).length,
    personaIds: (context.personas || []).map((p) => p.id),
    personaLabels: (context.personas || []).map((p) => p.label),
    personaText: (context.personas || []).map((p) => p.label).join(' ').toLowerCase(),
    text: [context.idea, context.problem].filter(Boolean).join(' ').toLowerCase(),
    device: context.options?.device,
    platforms: context.platform?.targets || []
  };
}

export function evaluate(condition, scope) {
  if (!condition) return true;
  if (condition.all) return condition.all.every((c) => evaluate(c, scope));
  if (condition.any) return condition.any.some((c) => evaluate(c, scope));
  if (condition.not) return !evaluate(condition.not, scope);
  const operator = OPERATORS[condition.op || 'truthy'];
  if (!operator) throw new Error(`Unknown rule operator: ${condition.op}`);
  return operator(get(scope, condition.fact), condition.value);
}
