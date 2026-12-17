import { expect, test } from "vitest";
import { amountOff, percentageOff, priceCart } from "../src/index.ts";
import type { CartItem, PricedCart, PricingRule } from "../src/index.ts";

const mug: CartItem = { sku: "mug", unitPriceInCents: 1250, quantity: 2 };
const pen: CartItem = { sku: "pen", unitPriceInCents: 199, quantity: 3 };

test("is 0 with no rules", () => {
  expect(priceCart([mug, pen], []).totalDiscountInCents).toBe(0);
});

test("is 0 for an empty cart", () => {
  expect(priceCart([], [amountOff(500)]).totalDiscountInCents).toBe(0);
});

test("is what one rule took off", () => {
  expect(priceCart([mug, pen], [amountOff(500)]).totalDiscountInCents).toBe(500);
});

test("adds up every rule", () => {
  expect(priceCart([mug, pen], [percentageOff(10), amountOff(500)]).totalDiscountInCents).toBe(810);
});

test("counts only what was really taken off when a rule asks for more than is left", () => {
  expect(priceCart([pen], [amountOff(500), amountOff(500)]).totalDiscountInCents).toBe(597);
});

test.each([
  [[]],
  [[amountOff(100)]],
  [[percentageOff(12.5), amountOff(300), percentageOff(3)]],
  [[amountOff(10_000)]],
])("is the subtotal minus the total (case %#)", (rules: PricingRule[]) => {
  const priced = priceCart([mug, pen], rules);
  expect(priced.totalDiscountInCents).toBe(priced.subtotalInCents - priced.totalInCents);
});

test("keeps every other field as it was", () => {
  const priced: PricedCart = priceCart([mug, pen], [percentageOff(10)]);

  expect(priced).toEqual({
    subtotalInCents: 3097,
    discounts: [{ ruleName: "10% off", amountInCents: 310 }],
    totalDiscountInCents: 310,
    totalInCents: 2787,
  });
});
