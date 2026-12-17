import { expect, test } from "vitest";
import { amountOff, percentageOff, priceCart } from "../src/index.ts";
import type { PricingRule } from "../src/index.ts";

const totalOf = (priceInCents: number, rules: PricingRule[]) =>
  priceCart([{ sku: "lamp", unitPriceInCents: priceInCents, quantity: 1 }], rules).totalInCents;

test.each([
  { priceInCents: 10_000, totalInCents: 9500 },
  { priceInCents: 5000, totalInCents: 4500 },
  { priceInCents: 3000, totalInCents: 2700 },
])("10% off up to $5.00 on $priceInCents cents leaves $totalInCents cents", ({ priceInCents, totalInCents }) => {
  expect(totalOf(priceInCents, [percentageOff(10, 500)])).toBe(totalInCents);
});

test("a cap of 0 takes nothing off", () => {
  expect(priceCart([{ sku: "lamp", unitPriceInCents: 10_000, quantity: 1 }], [percentageOff(10, 0)]).discounts).toEqual([]);
});

test("caps what is left after the rules before it", () => {
  expect(totalOf(10_000, [amountOff(1000), percentageOff(50, 2000)])).toBe(7000);
});

test.each([
  { percent: 10, capInCents: 500, name: "10% off up to $5.00" },
  { percent: 12.5, capInCents: 1999, name: "12.5% off up to $19.99" },
  { percent: 100 / 3, capInCents: 5, name: "33.33% off up to $0.05" },
])("names a $percent% rule capped at $capInCents cents", ({ percent, capInCents, name }) => {
  expect(percentageOff(percent, capInCents).name).toBe(name);
});

test("works and is named as before without a cap", () => {
  expect(percentageOff(15).name).toBe("15% off");
  expect(percentageOff(10, undefined).name).toBe("10% off");
  expect(totalOf(10_000, [percentageOff(10)])).toBe(9000);
});

test.each([-1, 2.5, Number.NaN, Number.POSITIVE_INFINITY])("rejects a cap of %s cents", (capInCents) => {
  expect(() => percentageOff(10, capInCents)).toThrow(RangeError);
});

test("still rejects a bad percent when there is a cap", () => {
  expect(() => percentageOff(101, 500)).toThrow(RangeError);
});
