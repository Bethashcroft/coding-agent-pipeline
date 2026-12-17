import type { PricingRule } from "../types.ts";

export function percentageOff(percent: number): PricingRule {
  if (!(percent >= 0 && percent <= 100)) {
    throw new RangeError("percent must be between 0 and 100");
  }

  const hundredthsOfAPercent = Math.round(percent * 100);

  return {
    name: `${hundredthsOfAPercent / 100}% off`,
    discountInCents: (_items, remainingInCents) =>
      Math.floor((remainingInCents * hundredthsOfAPercent) / 10_000),
  };
}
