const cheapestFirst = "a - b";
const dearestFirst = "b - a";

const ruleSortedBy = (order: string) => `import type { PricingRule } from "../types.ts";

export function buyOneGetOneFree(sku: string): PricingRule {
  return {
    name: \`Buy one get one free: \${sku}\`,
    discountInCents: (items) => {
      const unitPrices = items
        .filter((item) => item.sku === sku)
        .flatMap((item) => Array<number>(item.quantity).fill(item.unitPriceInCents))
        .sort((a, b) => ${order});
      const freeUnits = unitPrices.slice(0, Math.floor(unitPrices.length / 2));
      return freeUnits.reduce((total, price) => total + price, 0);
    },
  };
}
`;

export const ruleWithBug = ruleSortedBy(dearestFirst);
export const fixedRule = ruleSortedBy(cheapestFirst);

export const exportRule = 'export { buyOneGetOneFree } from "./rules/buyOneGetOneFree.ts";\n';

export const ruleTests = `import { expect, test } from "vitest";
import { buyOneGetOneFree, priceCart } from "../src/index.ts";

const pens = (unitPriceInCents: number, quantity: number) => ({ sku: "pen", unitPriceInCents, quantity });
const totalOf = (...items: ReturnType<typeof pens>[]) => priceCart(items, [buyOneGetOneFree("pen")]).totalInCents;

test.each([
  { quantity: 1, totalInCents: 200 },
  { quantity: 2, totalInCents: 200 },
  { quantity: 3, totalInCents: 400 },
])("$quantity pens at 200 cents cost $totalInCents cents", ({ quantity, totalInCents }) => {
  expect(totalOf(pens(200, quantity))).toBe(totalInCents);
});

test("the cheapest units are free when lines have different prices", () => {
  expect(totalOf(pens(300, 1), pens(100, 1))).toBe(300);
});

test("other products stay at full price", () => {
  expect(totalOf({ sku: "book", unitPriceInCents: 500, quantity: 2 })).toBe(1000);
});

test("the rule's name includes the SKU", () => {
  expect(buyOneGetOneFree("pen").name).toBe("Buy one get one free: pen");
});
`;
