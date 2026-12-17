Add a rule that only applies when the shopper spends enough.

Create `src/rules/whenSpendAtLeast.ts`, which exports `whenSpendAtLeast(minimumInCents: number, rule: PricingRule): PricingRule`. Export it from `src/index.ts` too.

- The new rule takes off what `rule` takes off, but only when the amount left to pay at that point is at least `minimumInCents`. Rules are applied in order, so the amount left to pay is the subtotal minus what earlier rules took off.
- When less than that is left to pay, it takes nothing off.
- `minimumInCents` must be a whole number of 0 or more. Anything else makes `whenSpendAtLeast` throw a `RangeError`.
- The new rule's name is the name of `rule`, then ` when you spend $`, the minimum in dollars with two decimal places, and ` or more`. For example, `whenSpendAtLeast(5000, amountOff(500)).name` is `$5.00 off when you spend $50.00 or more`.
