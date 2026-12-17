Fix a bug: a pricing rule can change the cart it is given.

`priceCart` passes the caller's cart items straight to each rule. A custom rule that changes them, for example by setting a quantity to 0, changing a price or removing a line, changes the caller's cart and what later rules see.

Change `priceCart` so that nothing a rule does to the items it is given can change the caller's cart or the items any other rule is given. A rule may still change the items it is given without any error. The changes just don't reach anyone else.

Carts and rules that change nothing are priced exactly as before.
