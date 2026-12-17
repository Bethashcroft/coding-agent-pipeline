import type { CartItem } from "./types.ts";

export function checkItem({ sku, quantity, unitPriceInCents }: CartItem): void {
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new RangeError(`Item "${sku}" must have a quantity that is a whole number of 1 or more`);
  }

  if (!Number.isInteger(unitPriceInCents) || unitPriceInCents < 0) {
    throw new RangeError(`Item "${sku}" must have a price that is a whole number of cents, 0 or more`);
  }
}
