import { discountFrom } from "./discountFrom.ts";
import { subtotal } from "./subtotal.ts";
import type { CartItem, Discount, PricedCart, PricingRule } from "./types.ts";

export function priceCart(items: CartItem[], rules: PricingRule[]): PricedCart {
  const subtotalInCents = subtotal(items);
  const discounts: Discount[] = [];
  let remainingInCents = subtotalInCents;

  for (const rule of rules) {
    const amountInCents = discountFrom(rule, copyOf(items), remainingInCents);
    if (amountInCents === 0) continue;
    discounts.push({ ruleName: rule.name, amountInCents });
    remainingInCents -= amountInCents;
  }

  return { subtotalInCents, discounts, totalInCents: remainingInCents };
}

function copyOf(items: CartItem[]): CartItem[] {
  return items.map((item) => ({ ...item }));
}
