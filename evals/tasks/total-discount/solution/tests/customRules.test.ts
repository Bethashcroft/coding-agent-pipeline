import { expect, test } from "vitest";
import { priceCart } from "../src/index.ts";
import type { CartItem, PricingRule } from "../src/index.ts";

const mug: CartItem = { sku: "mug", unitPriceInCents: 1250, quantity: 2 };

function ruleTakingOff(amountInCents: number): PricingRule {
  return { name: "custom", discountInCents: () => amountInCents };
}

test("gives each rule the cart items", () => {
  const oneCentPerItem: PricingRule = {
    name: "one cent per item",
    discountInCents: (items) => items.reduce((sum, item) => sum + item.quantity, 0),
  };

  expect(priceCart([mug], [oneCentPerItem]).totalInCents).toBe(2498);
});

test("ignores a rule that would raise the price", () => {
  expect(priceCart([mug], [ruleTakingOff(-100)])).toEqual({
    subtotalInCents: 2500,
    discounts: [],
    totalDiscountInCents: 0,
    totalInCents: 2500,
  });
});

test.each([Number.NaN, 0.5])("rejects a rule that takes off %s cents", (amountInCents) => {
  expect(() => priceCart([mug], [ruleTakingOff(amountInCents)])).toThrow(RangeError);
});
