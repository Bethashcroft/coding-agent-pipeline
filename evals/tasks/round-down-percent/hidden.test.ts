import { expect, test } from "vitest";
import { amountOff, percentageOff, priceCart } from "../src/index.ts";
import type { CartItem } from "../src/index.ts";

const cartWorth = (cents: number): CartItem[] => [{ sku: "lamp", unitPriceInCents: cents, quantity: 1 }];
const discountOf = (percent: number, cents: number) => priceCart(cartWorth(cents), [percentageOff(percent)]).discounts[0]?.amountInCents ?? 0;

test.each([
  { percent: 10, cents: 1999, discount: 199 },
  { percent: 10, cents: 1995, discount: 199 },
  { percent: 12.5, cents: 999, discount: 124 },
  { percent: 33, cents: 101, discount: 33 },
  { percent: 99.99, cents: 101, discount: 100 },
])("$percent% of $cents cents takes off $discount cents", ({ percent, cents, discount }) => {
  expect(discountOf(percent, cents)).toBe(discount);
});

test.each([
  { percent: 25, cents: 400, discount: 100 },
  { percent: 100, cents: 1999, discount: 1999 },
  { percent: 0, cents: 1999, discount: 0 },
])("still takes off exact amounts: $percent% of $cents cents is $discount cents", ({ percent, cents, discount }) => {
  expect(discountOf(percent, cents)).toBe(discount);
});

test("lists nothing when less than a cent comes off", () => {
  expect(priceCart(cartWorth(9999), [percentageOff(0.01)]).discounts).toEqual([]);
});

test("rounds down what is left after earlier rules", () => {
  expect(priceCart(cartWorth(2099), [amountOff(100), percentageOff(10)])).toEqual({
    subtotalInCents: 2099,
    discounts: [
      { ruleName: "$1.00 off", amountInCents: 100 },
      { ruleName: "10% off", amountInCents: 199 },
    ],
    totalInCents: 1800,
  });
});

test("keeps the name it had", () => {
  expect(percentageOff(12.5).name).toBe("12.5% off");
  expect(percentageOff(10.004).name).toBe("10% off");
});

test.each([-1, 101, Number.NaN])("still rejects a percent of %s", (percent) => {
  expect(() => percentageOff(percent)).toThrow(RangeError);
});
