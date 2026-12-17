Fix a bug: a rule that takes off a negative amount is quietly ignored.

If a pricing rule's `discountInCents` returns a negative number, `priceCart` treats it as 0. That hides mistakes in custom rules.

Change `priceCart` so that a rule that returns a negative number of cents makes it throw a `RangeError`. The message includes the rule's name.

Everything else stays as it is: a rule that takes off 0 is fine and isn't listed, a rule that asks for more than is left to pay only gets what is left, and a rule that returns something other than a whole number still throws.
