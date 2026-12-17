import { expect, test } from "vitest";
import { percentageOff, priceCart } from "../src/index.ts";
import type { CartItem, PricingRule } from "../src/index.ts";

const mug: CartItem = { sku: "mug", unitPriceInCents: 1250, quantity: 2 };
const pen: CartItem = { sku: "pen", unitPriceInCents: 199, quantity: 3 };

test.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])("rejects a quantity of %s", (quantity) => {
  expect(() => priceCart([{ ...pen, quantity }], [])).toThrow(RangeError);
});

test.each([-1, 99.5, Number.NaN, Number.POSITIVE_INFINITY])("rejects a price of %s cents", (unitPriceInCents) => {
  expect(() => priceCart([{ ...pen, unitPriceInCents }], [])).toThrow(RangeError);
});

test("names the SKU of the bad item", () => {
  expect(() => priceCart([mug, { sku: "odd-sku-7", unitPriceInCents: 100, quantity: -2 }], [])).toThrow(/odd-sku-7/);
});

test("rejects a bad item even after good ones", () => {
  expect(() => priceCart([mug, pen, { ...pen, quantity: 0 }], [])).toThrow(RangeError);
});

test("rejects bad items before any rule runs", () => {
  let ruleRan = false;
  const rule: PricingRule = {
    name: "watcher",
    discountInCents: () => {
      ruleRan = true;
      return 0;
    },
  };

  expect(() => priceCart([{ ...pen, quantity: -1 }], [rule])).toThrow(RangeError);
  expect(ruleRan).toBe(false);
});

test("accepts an item that costs nothing", () => {
  expect(priceCart([{ sku: "sticker", unitPriceInCents: 0, quantity: 2 }], [])).toEqual({
    subtotalInCents: 0,
    discounts: [],
    totalInCents: 0,
  });
});

test("prices valid carts exactly as before", () => {
  expect(priceCart([mug, pen], [percentageOff(10)])).toEqual({
    subtotalInCents: 3097,
    discounts: [{ ruleName: "10% off", amountInCents: 310 }],
    totalInCents: 2787,
  });
});

test("still prices an empty cart at zero", () => {
  expect(priceCart([], [percentageOff(10)])).toEqual({ subtotalInCents: 0, discounts: [], totalInCents: 0 });
});
