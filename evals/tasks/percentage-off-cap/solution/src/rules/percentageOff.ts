import type { PricingRule } from "../types.ts";

export function percentageOff(percent: number, capInCents?: number): PricingRule {
  if (!(percent >= 0 && percent <= 100)) {
    throw new RangeError("percent must be between 0 and 100");
  }

  if (capInCents !== undefined && !(Number.isInteger(capInCents) && capInCents >= 0)) {
    throw new RangeError("capInCents must be a whole number of 0 or more");
  }

  const hundredthsOfAPercent = Math.round(percent * 100);
  const name = `${hundredthsOfAPercent / 100}% off`;

  return {
    name: capInCents === undefined ? name : `${name} up to $${(capInCents / 100).toFixed(2)}`,
    discountInCents: (_items, remainingInCents) =>
      Math.min(Math.round((remainingInCents * hundredthsOfAPercent) / 10_000), capInCents ?? Number.POSITIVE_INFINITY),
  };
}
