import { expect, test } from "vitest";
import { amountOff, percentageOff, priceCart } from "../src/index.ts";

test.each([
  { priceInCents: 199, percent: 15, totalInCents: 170 },
  { priceInCents: 101, percent: 10, totalInCents: 91 },
  { priceInCents: 1500, percent: 2.3, totalInCents: 1466 },
])("$percent% off $priceInCents cents rounds the discount down to a whole cent", (example) => {
  const cart = [{ sku: "pen", unitPriceInCents: example.priceInCents, quantity: 1 }];

  expect(priceCart(cart, [percentageOff(example.percent)]).totalInCents).toBe(example.totalInCents);
});

test("percentageOff shows at most two decimal places in its name", () => {
  expect(percentageOff(100 / 3).name).toBe("33.33% off");
  expect(percentageOff(2.3).name).toBe("2.3% off");
});

test.each([-1, 101, Number.NaN])("percentageOff rejects %s percent", (percent) => {
  expect(() => percentageOff(percent)).toThrow(RangeError);
});

test.each([0, 100])("percentageOff accepts %s percent", (percent) => {
  expect(() => percentageOff(percent)).not.toThrow();
});

test.each([-1, 10.5, Number.NaN])("amountOff rejects %s cents", (amountInCents) => {
  expect(() => amountOff(amountInCents)).toThrow(RangeError);
});
