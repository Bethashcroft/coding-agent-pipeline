Change how `percentageOff` rounds.

Right now `percentageOff` rounds its discount to the nearest cent, so it can take off slightly more than the percentage. The shop wants it never to take off more.

Change `percentageOff` in `src/rules/percentageOff.ts` so the discount is always rounded down to a whole number of cents. Everything else about the rule, including its name and which percents it accepts, stays the same.
