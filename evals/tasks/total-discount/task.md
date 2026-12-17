Show how much a cart saves in total.

Add a `totalDiscountInCents` field to the `PricedCart` type in `src/types.ts`, and have `priceCart` fill it in.

- `totalDiscountInCents` is everything the rules took off, added up. It is the same as `subtotalInCents` minus `totalInCents`.
- With no discounts it is 0.
- Every other field stays exactly as it is now.
