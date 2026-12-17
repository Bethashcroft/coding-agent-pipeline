Fix a bug: `priceCart` accepts cart items that make no sense.

A cart line with a quantity of -1 lowers the total, and a quantity of 1.5 or a price of 99.5 cents gives a total that isn't a whole number of cents.

Change `priceCart` in `src/priceCart.ts` so that it throws a `RangeError` before it prices anything when any item:

- has a `quantity` that isn't a whole number of 1 or more, or
- has a `unitPriceInCents` that isn't a whole number of 0 or more.

The error message includes the item's SKU. An item that costs 0 cents is fine, and carts with only valid items are priced exactly as before.
