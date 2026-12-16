import type { CartItem, PricingRule } from "./types.ts";

export function discountFrom(rule: PricingRule, items: CartItem[], remainingInCents: number): number {
  const amountInCents = rule.discountInCents(items, remainingInCents);

  if (!Number.isInteger(amountInCents)) {
    throw new RangeError(`Rule "${rule.name}" must take off a whole number of cents`);
  }

  return Math.min(Math.max(amountInCents, 0), remainingInCents);
}
