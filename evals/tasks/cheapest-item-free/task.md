Add a "cheapest item free" rule.

Create `src/rules/cheapestItemFree.ts`, which exports `cheapestItemFree(minimumUnits: number): PricingRule`. Export it from `src/index.ts` too.

- When the cart has at least `minimumUnits` units in it, counting every SKU, one unit of the cheapest item is free.
- Only one unit is ever free, however many units are in the cart.
- With fewer units than that, the rule takes nothing off.
- Lines with a quantity of 0 don't count, and their item can't be the free one.
- `minimumUnits` must be a whole number of 1 or more. Anything else makes `cheapestItemFree` throw a `RangeError`.
- The rule's name is `Cheapest item free when you buy `, the minimum and ` or more`. For example, `cheapestItemFree(3).name` is `Cheapest item free when you buy 3 or more`.
