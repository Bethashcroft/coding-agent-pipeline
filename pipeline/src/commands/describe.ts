import type { Step, ToolCall, Turn } from "../agents/types.ts";

export function describeStep(agent: string, step: Step): string {
  return [`${agent}: ${step.text}`.trim(), ...step.toolCalls.map(describeToolCall)].join("\n");
}

export function describeTurn({ agent, outcome, text }: Turn): string {
  const name = `${agent.charAt(0).toUpperCase()}${agent.slice(1)}`;
  return `${name}: ${outcome}${outcome === "api_error" ? ` (${text})` : ""}`;
}

export function describeTotals(steps: Step[]): string {
  const total = (count: (step: Step) => number | null) => steps.reduce((sum, step) => sum + (count(step) ?? 0), 0);
  const cached = total((step) => step.usage.cache_read_input_tokens);
  const input = cached + total((step) => step.usage.input_tokens + (step.usage.cache_creation_input_tokens ?? 0));
  const output = total((step) => step.usage.output_tokens);
  const cost = total((step) => step.costInDollars);

  return [
    `Calls: ${steps.length}`,
    `Tokens: ${withCommas(input)} in (${withCommas(cached)} from the cache), ${withCommas(output)} out`,
    `Cost: $${cost.toFixed(4)}`,
  ].join("\n");
}

function describeToolCall({ name, input, output, failed }: ToolCall): string {
  const path = (input as { path?: unknown } | null)?.path;
  const target = typeof path === "string" ? ` ${path}` : "";
  return `  ${name}${target}${failed ? ` (refused: ${output})` : ""}`;
}

function withCommas(count: number): string {
  return count.toLocaleString("en-GB");
}
