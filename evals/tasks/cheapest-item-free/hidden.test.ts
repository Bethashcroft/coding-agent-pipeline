import { expect, test } from "vitest";
import { cheapestItemFree, priceCart } from "../src/index.ts";
import type { CartItem } from "../src/index.ts";

const item = (sku: string, unitPriceInCents: number, quantity = 1): CartItem => ({ sku, unitPriceInCents, quantity });
const totalOf = (items: CartItem[], minimumUnits = 3) => priceCart(items, [cheapestItemFree(minimumUnits)]).totalInCents;

test("gives away the cheapest of three different items", () => {
  expect(totalOf([item("book", 1000), item("pen", 200), item("mug", 500)])).toBe(1500);
});

test("counts units, not lines", () => {
  expect(totalOf([item("pen", 200, 3)])).toBe(400);
});

test("gives away only one unit however many there are", () => {
  expect(totalOf([item("pen", 200, 10), item("book", 1000)])).toBe(2800);
});

test.each([
  { pens: 1, totalInCents: 600 },
  { pens: 2, totalInCents: 600 },
])("$pens pens at 100 cents and a book at 500 cents cost $totalInCents cents", ({ pens, totalInCents }) => {
  expect(totalOf([item("pen", 100, pens), item("book", 500)])).toBe(totalInCents);
});

test("takes nothing off below the minimum", () => {
  expect(priceCart([item("pen", 200, 2)], [cheapestItemFree(3)]).discounts).toEqual([]);
});

test("doesn't count lines with a quantity of 0", () => {
  expect(totalOf([item("pen", 100, 0), item("book", 1000, 2)])).toBe(2000);
});

test("doesn't give away an item with a quantity of 0", () => {
  expect(totalOf([item("pen", 100, 0), item("book", 1000, 3)])).toBe(2000);
});

test("gives away the only item when the minimum is 1", () => {
  expect(totalOf([item("lamp", 4500)], 1)).toBe(0);
});

test("prices an empty cart at zero", () => {
  expect(priceCart([], [cheapestItemFree(1)])).toEqual({ subtotalInCents: 0, discounts: [], totalInCents: 0 });
});

test("lists the discount under the rule's name", () => {
  expect(priceCart([item("book", 1000), item("pen", 200), item("mug", 500)], [cheapestItemFree(3)]).discounts).toEqual([
    { ruleName: "Cheapest item free when you buy 3 or more", amountInCents: 200 },
  ]);
});

test.each([0, -1, 1.5, Number.NaN])("rejects a minimum of %s", (minimumUnits) => {
  expect(() => cheapestItemFree(minimumUnits)).toThrow(RangeError);
});
