import type Anthropic from "@anthropic-ai/sdk";
import { type Tool, ToolError } from "../tools/tool.ts";
import { millisecondsSince } from "../millisecondsSince.ts";
import type { ToolCall } from "./types.ts";

export async function runTools(tools: Tool[], content: Anthropic.ContentBlock[]): Promise<ToolCall[]> {
  const calls: ToolCall[] = [];
  for (const block of content) {
    if (block.type === "tool_use") calls.push(await runTool(tools, block));
  }
  return calls;
}

async function runTool(tools: Tool[], { id, name, input }: Anthropic.ToolUseBlock): Promise<ToolCall> {
  const started = performance.now();
  const { output, failed } = await outputOf(tools, name, input);
  return { id, name, input, output, failed, durationMs: millisecondsSince(started) };
}

async function outputOf(tools: Tool[], name: string, input: unknown) {
  try {
    const tool = tools.find((candidate) => candidate.definition.name === name);
    if (!tool) throw new ToolError(`There is no tool called ${name}`);
    return { output: await tool.run(input), failed: false };
  } catch (error) {
    if (!(error instanceof ToolError)) throw error;
    return { output: error.message, failed: true };
  }
}
