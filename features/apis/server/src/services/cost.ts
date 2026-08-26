/**
 * Bonus: what this stack costs per month.
 *
 * Every figure is arithmetic over the cost_model stored on each catalogue row.
 * The model is deliberately crude - a base fee, a free allowance, a unit price
 * and an assumed consumption per user - because a more elaborate model would
 * imply an accuracy nobody has. What it is good for is the shape of the
 * answer: which line item dominates, and at what user count the free tiers
 * run out. That is the decision a founder is actually making.
 */
import type { CostEstimate, CostLine } from '@vwp/shared';

import type { RankedApi } from './rank.js';

export interface CostInput {
  expectedUsers: number;
  selections: { capability: string; ranked: RankedApi }[];
}

export function estimateCost(input: CostInput): CostEstimate {
  const users = Math.max(1, Math.round(input.expectedUsers));
  const lines: CostLine[] = [];
  const seen = new Set<string>();

  for (const { capability, ranked } of input.selections) {
    const api = ranked.api;
    // One bill per vendor, even when it covers several capabilities. Charging
    // Supabase twice because it does auth and storage would be wrong.
    if (seen.has(api.slug)) continue;
    seen.add(api.slug);

    const model = api.costModel;
    if (!model) continue;

    const estimatedUnits = model.unitsPerUserPerMonth * users;
    const billableUnits = Math.max(0, estimatedUnits - model.freeUnits);
    const usageCost = billableUnits * model.unitPrice;
    const total = model.monthlyBase + usageCost;

    lines.push({
      apiName: api.name,
      capability: capability as CostLine['capability'],
      monthlyBase: round2(model.monthlyBase),
      usageCost: round2(usageCost),
      total: round2(total),
      unit: model.unit,
      estimatedUnits: Math.round(estimatedUnits),
      withinFreeTier: billableUnits === 0 && model.monthlyBase === 0,
    });
  }

  lines.sort((a, b) => b.total - a.total);

  const monthlyTotal = round2(lines.reduce((sum, l) => sum + l.total, 0));
  const freeOnly = round2(
    lines.filter((l) => l.withinFreeTier).reduce((sum, l) => sum + l.total, 0),
  );

  const free = lines.filter((l) => l.withinFreeTier).length;
  const biggest = lines[0];

  const note =
    lines.length === 0
      ? 'No cost model is recorded for the recommended APIs yet.'
      : `At ${users.toLocaleString()} monthly active users, ${free} of ${lines.length} services stay inside their free tier. ` +
        (biggest && biggest.total > 0
          ? `${biggest.apiName} is the largest line at $${biggest.total.toFixed(2)}/month. `
          : '') +
        'Figures are indicative: they assume average usage per user and ignore annual discounts, so treat them as an order of magnitude rather than a quote.';

  return {
    expectedUsers: users,
    currency: 'USD',
    lines,
    monthlyTotal,
    monthlyTotalFreeTierOnly: freeOnly,
    note,
  };
}

/**
 * Where the bill stops being zero.
 *
 * More useful than the point estimate: it answers "how far can I get before I
 * need a credit card", which is the question at prototype stage.
 */
export function firstPaidThreshold(input: CostInput): number | null {
  for (const users of [10, 50, 100, 250, 500, 1000, 2500, 5000, 10_000, 50_000]) {
    const estimate = estimateCost({ ...input, expectedUsers: users });
    if (estimate.monthlyTotal > 0) return users;
  }
  return null;
}

const round2 = (n: number): number => Math.round(n * 100) / 100;
