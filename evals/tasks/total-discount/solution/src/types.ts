export type CartItem = {
  sku: string;
  unitPriceInCents: number;
  quantity: number;
};

export type PricingRule = {
  name: string;
  discountInCents: (items: CartItem[], remainingInCents: number) => number;
};

export type Discount = {
  ruleName: string;
  amountInCents: number;
};

export type PricedCart = {
  subtotalInCents: number;
  discounts: Discount[];
  totalDiscountInCents: number;
  totalInCents: number;
};
