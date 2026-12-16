import type { PricingRule } from "../types.ts";

export function amountOff(amountInCents: number): PricingRule {
  if (!Number.isInteger(amountInCents) || amountInCents < 0) {
    throw new RangeError("amountInCents must be a whole number of 0 or more");
  }

  return {
    name: `$${(amountInCents / 100).toFixed(2)} off`,
    discountInCents: () => amountInCents,
  };
}
