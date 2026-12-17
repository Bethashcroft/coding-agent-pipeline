import { expect, test } from "vitest";
import { buyOneGetOneFree, priceCart } from "../src/index.ts";
import type { CartItem } from "../src/index.ts";

const pens = (unitPriceInCents: number, quantity: number): CartItem => ({ sku: "pen", unitPriceInCents, quantity });
const totalOf = (...items: CartItem[]) => priceCart(items, [buyOneGetOneFree("pen")]).totalInCents;

test.each([
  { quantity: 1, totalInCents: 300 },
  { quantity: 2, totalInCents: 300 },
  { quantity: 3, totalInCents: 600 },
  { quantity: 4, totalInCents: 600 },
  { quantity: 5, totalInCents: 900 },
])("$quantity pens at 300 cents cost $totalInCents cents", ({ quantity, totalInCents }) => {
  expect(totalOf(pens(300, quantity))).toBe(totalInCents);
});

test("counts units of the SKU on different lines together", () => {
  expect(totalOf(pens(300, 1), pens(300, 1))).toBe(300);
});

test("gives away the cheapest unit when lines have different prices", () => {
  expect(totalOf(pens(500, 1), pens(200, 2))).toBe(700);
});

test("gives away the cheapest units when more than one is free", () => {
  expect(totalOf(pens(500, 2), pens(100, 2))).toBe(1000);
});

test("leaves other SKUs at full price", () => {
  expect(totalOf(pens(300, 2), { sku: "book", unitPriceInCents: 1000, quantity: 2 })).toBe(2300);
});

test.each([[[pens(300, 1)]], [[]], [[{ sku: "book", unitPriceInCents: 1000, quantity: 4 }]]])(
  "takes nothing off with fewer than two units: %j",
  (items) => {
    expect(priceCart(items, [buyOneGetOneFree("pen")]).discounts).toEqual([]);
  },
);

test("lists the discount under the rule's name", () => {
  expect(priceCart([pens(300, 2)], [buyOneGetOneFree("pen")]).discounts).toEqual([
    { ruleName: "Buy one get one free: pen", amountInCents: 300 },
  ]);
});

test("names the rule after the SKU", () => {
  expect(buyOneGetOneFree("mug-42").name).toBe("Buy one get one free: mug-42");
});
