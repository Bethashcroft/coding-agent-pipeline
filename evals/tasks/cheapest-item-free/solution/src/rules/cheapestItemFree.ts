import type { CartItem, PricingRule } from "../types.ts";

export function cheapestItemFree(minimumUnits: number): PricingRule {
  if (!Number.isInteger(minimumUnits) || minimumUnits < 1) {
    throw new RangeError("minimumUnits must be a whole number of 1 or more");
  }

  return {
    name: `Cheapest item free when you buy ${minimumUnits} or more`,
    discountInCents: (items) => priceOfCheapest(items.filter((item) => item.quantity > 0), minimumUnits),
  };
}

function priceOfCheapest(items: CartItem[], minimumUnits: number): number {
  const units = items.reduce((sum, item) => sum + item.quantity, 0);
  if (units < minimumUnits) return 0;
  return Math.min(...items.map((item) => item.unitPriceInCents));
}
