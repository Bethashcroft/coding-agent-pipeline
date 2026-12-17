Add a bulk discount rule.

Create `src/rules/bulkDiscount.ts`, which exports `bulkDiscount(sku: string, minimumQuantity: number, percent: number): PricingRule`. Export it from `src/index.ts` too.

- When the cart has at least `minimumQuantity` units of that SKU, the rule takes `percent` off the full price of all those units. The same SKU can be on more than one cart line. Count its units together.
- Round the discount to the nearest cent. Half a cent rounds up.
- With fewer units than `minimumQuantity`, the rule takes nothing off.
- `minimumQuantity` must be a whole number of 1 or more, and `percent` must be from 0 to 100. Anything else makes `bulkDiscount` throw a `RangeError`.
- The rule's name is the percent, then `% off `, the SKU, ` when you buy `, the minimum quantity and ` or more`. For example, `bulkDiscount("pen", 10, 15).name` is `15% off pen when you buy 10 or more`.
