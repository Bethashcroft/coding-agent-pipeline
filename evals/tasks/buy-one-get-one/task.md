Add a buy-one-get-one-free rule.

Create `src/rules/buyOneGetOneFree.ts`, which exports `buyOneGetOneFree(sku: string): PricingRule`. Export it from `src/index.ts` too.

- For every two units of that SKU in the cart, one unit is free. A leftover single unit is charged at full price.
- The same SKU can be on more than one cart line. Count its units together.
- If those lines have different prices, the cheapest units are the free ones.
- The rule takes nothing off when the cart has fewer than two units of that SKU.
- The rule's name is `Buy one get one free: ` followed by the SKU.
