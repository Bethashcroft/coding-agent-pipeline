Let `percentageOff` cap how much it takes off.

Change `percentageOff` in `src/rules/percentageOff.ts` so it takes an optional second argument, `capInCents`.

- With a cap, the rule takes off the percentage as it does now, but never more than `capInCents`.
- The cap must be a whole number of 0 or more. Anything else makes `percentageOff` throw a `RangeError`.
- A capped rule's name ends with ` up to $` and the cap in dollars with two decimal places. For example, `percentageOff(10, 500).name` is `10% off up to $5.00`.
- Without a cap, the rule works and is named exactly as it is now.
