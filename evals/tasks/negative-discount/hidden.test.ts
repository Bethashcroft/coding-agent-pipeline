import { expect, test } from "vitest";
import { amountOff, priceCart } from "../src/index.ts";
import type { CartItem, PricingRule } from "../src/index.ts";

const pen: CartItem = { sku: "pen", unitPriceInCents: 199, quantity: 3 };
const takesOff = (cents: number, name = "custom"): PricingRule => ({ name, discountInCents: () => cents });

test.each([-1, -500, Number.MIN_SAFE_INTEGER])("rejects a rule that takes off %s cents", (cents) => {
  expect(() => priceCart([pen], [takesOff(cents)])).toThrow(RangeError);
});

test("names the rule in the message", () => {
  expect(() => priceCart([pen], [takesOff(-1, "Loyalty bonus 7")])).toThrow(/Loyalty bonus 7/);
});

test("rejects a negative amount from a later rule", () => {
  expect(() => priceCart([pen], [amountOff(100), takesOff(-1)])).toThrow(RangeError);
});

test("rejects a negative amount even when nothing is left to pay", () => {
  expect(() => priceCart([pen], [amountOff(1000), takesOff(-1)])).toThrow(RangeError);
});

test("accepts minus zero as nothing off", () => {
  expect(priceCart([pen], [takesOff(-0)])).toEqual({ subtotalInCents: 597, discounts: [], totalInCents: 597 });
});

test("still lists nothing for a rule that takes off 0", () => {
  expect(priceCart([pen], [takesOff(0)]).discounts).toEqual([]);
});

test("still gives a rule no more than is left to pay", () => {
  expect(priceCart([pen], [takesOff(1000)])).toEqual({
    subtotalInCents: 597,
    discounts: [{ ruleName: "custom", amountInCents: 597 }],
    totalInCents: 0,
  });
});

test("still rejects an amount that isn't a whole number", () => {
  expect(() => priceCart([pen], [takesOff(1.5)])).toThrow(RangeError);
});
