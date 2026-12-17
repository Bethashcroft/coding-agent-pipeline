import { expect, test } from "vitest";
import { amountOff, percentageOff, priceCart } from "../src/index.ts";
import type { CartItem } from "../src/index.ts";

const mug: CartItem = { sku: "mug", unitPriceInCents: 1250, quantity: 2 };
const pen: CartItem = { sku: "pen", unitPriceInCents: 199, quantity: 3 };

test("adds up price times quantity when there are no rules", () => {
  expect(priceCart([mug, pen], [])).toEqual({
    subtotalInCents: 3097,
    discounts: [],
    totalDiscountInCents: 0,
    totalInCents: 3097,
  });
});

test("prices an empty cart at zero", () => {
  expect(priceCart([], [percentageOff(10)])).toEqual({
    subtotalInCents: 0,
    discounts: [],
    totalDiscountInCents: 0,
    totalInCents: 0,
  });
});

test("lists each discount by name and takes it off the total", () => {
  expect(priceCart([mug], [percentageOff(10)])).toEqual({
    subtotalInCents: 2500,
    discounts: [{ ruleName: "10% off", amountInCents: 250 }],
    totalDiscountInCents: 250,
    totalInCents: 2250,
  });
});

test("applies each rule to what is left after the rules before it", () => {
  const percentageFirst = priceCart([mug], [percentageOff(10), amountOff(500)]);
  const amountFirst = priceCart([mug], [amountOff(500), percentageOff(10)]);

  expect(percentageFirst.totalInCents).toBe(1750);
  expect(amountFirst.totalInCents).toBe(1800);
});

test("never takes the total below zero", () => {
  expect(priceCart([pen], [amountOff(1000)])).toEqual({
    subtotalInCents: 597,
    discounts: [{ ruleName: "$10.00 off", amountInCents: 597 }],
    totalDiscountInCents: 597,
    totalInCents: 0,
  });
});

test("leaves out rules that take nothing off", () => {
  expect(priceCart([mug], [amountOff(2500), percentageOff(10)]).discounts).toEqual([
    { ruleName: "$25.00 off", amountInCents: 2500 },
  ]);
});
