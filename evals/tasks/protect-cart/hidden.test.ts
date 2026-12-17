import { expect, test } from "vitest";
import { amountOff, percentageOff, priceCart } from "../src/index.ts";
import type { CartItem, PricingRule } from "../src/index.ts";

const cart = (): CartItem[] => [
  { sku: "mug", unitPriceInCents: 1250, quantity: 2 },
  { sku: "pen", unitPriceInCents: 199, quantity: 3 },
];

const changes = (change: (items: CartItem[]) => void): PricingRule => ({
  name: "meddler",
  discountInCents: (items) => {
    change(items);
    return 0;
  },
});

const watcher = () => {
  const seen: CartItem[][] = [];
  const rule: PricingRule = {
    name: "watcher",
    discountInCents: (items) => {
      seen.push(structuredClone(items));
      return 0;
    },
  };
  return { seen, rule };
};

const meddling = {
  "sets a quantity to 0": (items: CartItem[]) => {
    items[0]!.quantity = 0;
  },
  "changes a price": (items: CartItem[]) => {
    items[1]!.unitPriceInCents = 1;
  },
  "changes a SKU": (items: CartItem[]) => {
    items[0]!.sku = "free-mug";
  },
  "removes a line": (items: CartItem[]) => {
    items.splice(0, 1);
  },
  "empties the cart": (items: CartItem[]) => {
    items.length = 0;
  },
  "adds a line": (items: CartItem[]) => {
    items.push({ sku: "gift", unitPriceInCents: 0, quantity: 1 });
  },
};

test.each(Object.entries(meddling))("a rule that %s doesn't change the caller's cart", (_name, change) => {
  const items = cart();
  priceCart(items, [changes(change)]);

  expect(items).toEqual(cart());
});

test.each(Object.entries(meddling))("a rule that %s doesn't change what later rules see", (_name, change) => {
  const { seen, rule } = watcher();
  priceCart(cart(), [changes(change), rule]);

  expect(seen).toEqual([cart()]);
});

test("each rule is given the cart as it is", () => {
  const first = watcher();
  const second = watcher();
  priceCart(cart(), [first.rule, amountOff(100), second.rule]);

  expect([...first.seen, ...second.seen]).toEqual([cart(), cart()]);
});

test("prices carts exactly as before", () => {
  expect(priceCart(cart(), [percentageOff(10), amountOff(500)])).toEqual({
    subtotalInCents: 3097,
    discounts: [
      { ruleName: "10% off", amountInCents: 310 },
      { ruleName: "$5.00 off", amountInCents: 500 },
    ],
    totalInCents: 2287,
  });
});
