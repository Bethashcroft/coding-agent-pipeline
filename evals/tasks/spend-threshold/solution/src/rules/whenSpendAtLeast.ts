import type { PricingRule } from "../types.ts";

export function whenSpendAtLeast(minimumInCents: number, rule: PricingRule): PricingRule {
  if (!Number.isInteger(minimumInCents) || minimumInCents < 0) {
    throw new RangeError("minimumInCents must be a whole number of 0 or more");
  }

  return {
    name: `${rule.name} when you spend $${(minimumInCents / 100).toFixed(2)} or more`,
    discountInCents: (items, remainingInCents) =>
      remainingInCents >= minimumInCents ? rule.discountInCents(items, remainingInCents) : 0,
  };
}
