import type Anthropic from "@anthropic-ai/sdk";
import { expect, test } from "vitest";
import { createBudget } from "../src/coordinator/budget.ts";
import { costInDollars, highestCostInDollars } from "../src/coordinator/cost.ts";

const million = 1_000_000;

test("prices each kind of token at its own rate", () => {
  const usage = {
    input_tokens: million,
    cache_creation_input_tokens: million,
    cache_read_input_tokens: million,
    output_tokens: million,
  } as Anthropic.Usage;

  expect(costInDollars("claude-opus-5-5", usage)).toBeCloseTo(4 + 5 + 0.2 + 20, 10);
});

test("treats missing cache counts as zero", () => {
  const usage = {
    input_tokens: million,
    cache_creation_input_tokens: null,
    cache_read_input_tokens: null,
    output_tokens: 0,
  } as Anthropic.Usage;

  expect(costInDollars("claude-opus-5-5", usage)).toBe(4);
});

test("refuses to guess the price of a model it does not know", () => {
  expect(() => costInDollars("claude-unknown", {} as Anthropic.Usage)).toThrow("claude-unknown");
});

test("the highest cost covers a full-length reply and every byte of the request", () => {
  const content = "é".repeat(million / 2);
  const request = { model: "claude-opus-5-5", max_tokens: million, messages: [{ role: "user" as const, content }] };

  expect(highestCostInDollars(request)).toBeGreaterThan(5 + 20);
  expect(highestCostInDollars(request)).toBeLessThan(5.1 + 20);
});

test("a budget covers spending up to its cap and no further", () => {
  const budget = createBudget(2);
  budget.spend(1.5);

  expect(budget.spentInDollars()).toBe(1.5);
  expect(budget.covers(0.5)).toBe(true);
  expect(budget.covers(0.51)).toBe(false);
});
