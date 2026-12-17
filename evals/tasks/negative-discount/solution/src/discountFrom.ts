import type { CartItem, PricingRule } from "./types.ts";

export function discountFrom(rule: PricingRule, items: CartItem[], remainingInCents: number): number {
  const amountInCents = rule.discountInCents(items, remainingInCents);

  if (!Number.isInteger(amountInCents)) {
    throw new RangeError(`Rule "${rule.name}" must take off a whole number of cents`);
  }
  if (amountInCents < 0) {
    throw new RangeError(`Rule "${rule.name}" can't take off a negative amount`);
  }

  return Math.min(amountInCents, remainingInCents);
}
