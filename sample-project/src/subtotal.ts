import type { CartItem } from "./types.ts";

export function subtotal(items: CartItem[]): number {
  return items.reduce((sum, item) => sum + item.unitPriceInCents * item.quantity, 0);
}
