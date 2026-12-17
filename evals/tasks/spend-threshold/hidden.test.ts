import { expect, test } from "vitest";
import { amountOff, percentageOff, priceCart, whenSpendAtLeast } from "../src/index.ts";
import type { CartItem, PricingRule } from "../src/index.ts";

const cartWorth = (cents: number): CartItem[] => [{ sku: "lamp", unitPriceInCents: cents, quantity: 1 }];
const fiveOffOverFifty = () => whenSpendAtLeast(5000, amountOff(500));

test.each([
  { cents: 4999, totalInCents: 4999 },
  { cents: 5000, totalInCents: 4500 },
  { cents: 6000, totalInCents: 5500 },
])("a cart worth $cents cents costs $totalInCents cents", ({ cents, totalInCents }) => {
  expect(priceCart(cartWorth(cents), [fiveOffOverFifty()]).totalInCents).toBe(totalInCents);
});

test("judges the spend after earlier rules", () => {
  expect(priceCart(cartWorth(5000), [amountOff(100), fiveOffOverFifty()]).totalInCents).toBe(4900);
});

test("later rules see what it took off", () => {
  expect(priceCart(cartWorth(5000), [whenSpendAtLeast(5000, percentageOff(10)), percentageOff(10)]).totalInCents).toBe(4050);
});

test("gives the inner rule the items and the amount left to pay", () => {
  const seen: unknown[] = [];
  const inner: PricingRule = {
    name: "watcher",
    discountInCents: (items, remainingInCents) => {
      seen.push(items, remainingInCents);
      return 7;
    },
  };

  expect(priceCart(cartWorth(300), [amountOff(100), whenSpendAtLeast(150, inner)]).totalInCents).toBe(193);
  expect(seen).toEqual([cartWorth(300), 200]);
});

test("always applies with a minimum of 0", () => {
  expect(priceCart(cartWorth(300), [whenSpendAtLeast(0, amountOff(100))]).totalInCents).toBe(200);
});

test("lists the discount under its own name", () => {
  expect(priceCart(cartWorth(5000), [fiveOffOverFifty()]).discounts).toEqual([
    { ruleName: "$5.00 off when you spend $50.00 or more", amountInCents: 500 },
  ]);
});

test("lists nothing when the spend is too low", () => {
  expect(priceCart(cartWorth(4999), [fiveOffOverFifty()]).discounts).toEqual([]);
});

test("names the minimum in dollars and cents", () => {
  expect(whenSpendAtLeast(2550, percentageOff(10)).name).toBe("10% off when you spend $25.50 or more");
});

test.each([-1, 2.5, Number.NaN])("rejects a minimum of %s cents", (minimumInCents) => {
  expect(() => whenSpendAtLeast(minimumInCents, amountOff(100))).toThrow(RangeError);
});
