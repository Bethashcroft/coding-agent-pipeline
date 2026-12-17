import type Anthropic from "@anthropic-ai/sdk";
import type { ModelRequest } from "../agents/types.ts";

type Prices = { input: number; cacheWrite: number; cacheRead: number; output: number };

const million = 1_000_000;
const hiddenPromptTokens = 1000;

const dollarsPerMillionTokens: Record<string, Prices> = {
  "claude-opus-5-5": { input: 4, cacheWrite: 5, cacheRead: 0.2, output: 20 },
};

export function costInDollars(model: string, usage: Anthropic.Usage): number {
  const prices = pricesFor(model);
  const total =
    usage.input_tokens * prices.input +
    (usage.cache_creation_input_tokens ?? 0) * prices.cacheWrite +
    (usage.cache_read_input_tokens ?? 0) * prices.cacheRead +
    usage.output_tokens * prices.output;
  return total / million;
}

export function highestCostInDollars(request: ModelRequest): number {
  const prices = pricesFor(request.model);
  const mostInputTokens = Buffer.byteLength(JSON.stringify(request)) + hiddenPromptTokens;
  return (mostInputTokens * prices.cacheWrite + request.max_tokens * prices.output) / million;
}

function pricesFor(model: string): Prices {
  if (!Object.hasOwn(dollarsPerMillionTokens, model)) throw new Error(`There is no price for the model ${model}`);
  return dollarsPerMillionTokens[model]!;
}
