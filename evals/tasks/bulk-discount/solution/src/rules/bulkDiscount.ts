import type { CartItem, PricingRule } from "../types.ts";

export function bulkDiscount(sku: string, minimumQuantity: number, percent: number): PricingRule {
  if (!Number.isInteger(minimumQuantity) || minimumQuantity < 1) {
    throw new RangeError("minimumQuantity must be a whole number of 1 or more");
  }
  if (!(percent >= 0 && percent <= 100)) {
    throw new RangeError("percent must be between 0 and 100");
  }

  return {
    name: `${percent}% off ${sku} when you buy ${minimumQuantity} or more`,
    discountInCents: (items) => discountOn(items.filter((item) => item.sku === sku), minimumQuantity, percent),
  };
}

function discountOn(items: CartItem[], minimumQuantity: number, percent: number): number {
  const units = items.reduce((sum, item) => sum + item.quantity, 0);
  if (units < minimumQuantity) return 0;
  const priceInCents = items.reduce((sum, item) => sum + item.unitPriceInCents * item.quantity, 0);
  return Math.round((priceInCents * percent) / 100);
}
