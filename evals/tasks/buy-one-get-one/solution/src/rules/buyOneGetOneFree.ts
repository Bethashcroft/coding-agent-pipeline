import type { CartItem, PricingRule } from "../types.ts";

export function buyOneGetOneFree(sku: string): PricingRule {
  return {
    name: `Buy one get one free: ${sku}`,
    discountInCents: (items) => priceOfFreeUnits(items.filter((item) => item.sku === sku)),
  };
}

function priceOfFreeUnits(items: CartItem[]): number {
  const cheapestFirst = [...items].sort((a, b) => a.unitPriceInCents - b.unitPriceInCents);
  let freeUnits = Math.floor(items.reduce((sum, item) => sum + item.quantity, 0) / 2);
  let priceInCents = 0;

  for (const item of cheapestFirst) {
    const free = Math.min(item.quantity, freeUnits);
    priceInCents += free * item.unitPriceInCents;
    freeUnits -= free;
  }

  return priceInCents;
}
