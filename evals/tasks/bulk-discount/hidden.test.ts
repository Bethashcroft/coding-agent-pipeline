import { expect, test } from "vitest";
import { bulkDiscount, priceCart } from "../src/index.ts";
import type { CartItem } from "../src/index.ts";

const pens = (unitPriceInCents: number, quantity: number): CartItem => ({ sku: "pen", unitPriceInCents, quantity });
const totalOf = (items: CartItem[], rule = bulkDiscount("pen", 10, 15)) => priceCart(items, [rule]).totalInCents;

test.each([
  { quantity: 9, totalInCents: 900 },
  { quantity: 10, totalInCents: 850 },
  { quantity: 12, totalInCents: 1020 },
])("$quantity pens at 100 cents cost $totalInCents cents", ({ quantity, totalInCents }) => {
  expect(totalOf([pens(100, quantity)])).toBe(totalInCents);
});

test("counts units of the SKU on different lines together", () => {
  expect(totalOf([pens(100, 6), pens(200, 4)])).toBe(1190);
});

test("leaves other SKUs at full price", () => {
  expect(totalOf([pens(100, 10), { sku: "book", unitPriceInCents: 1000, quantity: 20 }])).toBe(20_850);
});

test("doesn't count other SKUs towards the minimum", () => {
  expect(totalOf([pens(100, 5), { sku: "book", unitPriceInCents: 1000, quantity: 5 }])).toBe(5500);
});

test.each([
  { unitPriceInCents: 50, quantity: 3, percent: 1, totalInCents: 148 },
  { unitPriceInCents: 101, quantity: 1, percent: 10, totalInCents: 91 },
  { unitPriceInCents: 199, quantity: 1, percent: 10, totalInCents: 179 },
])("rounds $percent% of $unitPriceInCents cents x $quantity to the nearest cent", ({ unitPriceInCents, quantity, percent, totalInCents }) => {
  expect(totalOf([pens(unitPriceInCents, quantity)], bulkDiscount("pen", 1, percent))).toBe(totalInCents);
});

test("takes everything off at 100%", () => {
  expect(totalOf([pens(250, 4)], bulkDiscount("pen", 2, 100))).toBe(0);
});

test("lists the discount under the rule's name", () => {
  expect(priceCart([pens(100, 10)], [bulkDiscount("pen", 10, 15)]).discounts).toEqual([
    { ruleName: "15% off pen when you buy 10 or more", amountInCents: 150 },
  ]);
});

test("lists nothing when it takes nothing off", () => {
  expect(priceCart([pens(100, 10)], [bulkDiscount("pen", 10, 0)]).discounts).toEqual([]);
});

test("names a percent with decimals as it is given", () => {
  expect(bulkDiscount("mug", 3, 12.5).name).toBe("12.5% off mug when you buy 3 or more");
});

test.each([0, -1, 2.5, Number.NaN])("rejects a minimum quantity of %s", (minimumQuantity) => {
  expect(() => bulkDiscount("pen", minimumQuantity, 10)).toThrow(RangeError);
});

test.each([-1, 100.5, Number.NaN])("rejects a percent of %s", (percent) => {
  expect(() => bulkDiscount("pen", 10, percent)).toThrow(RangeError);
});
