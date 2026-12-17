import type Anthropic from "@anthropic-ai/sdk";
import type { Tool } from "../tools/tool.ts";

export type ModelRequest = Anthropic.MessageCreateParamsNonStreaming;

export type SendRequest = (request: ModelRequest) => Promise<Anthropic.Message>;

export type Agent = {
  name: string;
  model: string;
  effort: "low" | "medium" | "high" | "xhigh" | "max";
  instructions: string;
  tools: Tool[];
  replyFormat?: Anthropic.JSONOutputFormat;
  maxCalls: number;
  maxTokensPerReply: number;
};

export type ToolCall = {
  id: string;
  name: string;
  input: unknown;
  output: string;
  failed: boolean;
  durationMs: number;
};

export type Step = {
  text: string;
  stopReason: Anthropic.Message["stop_reason"];
  toolCalls: ToolCall[];
  usage: Anthropic.Usage;
  costInDollars: number;
  durationMs: number;
};

export type Outcome =
  | "finished"
  | "cost_cap"
  | "call_limit"
  | "refused"
  | "cut_off"
  | "unexpected_stop"
  | "api_error"
  | "error";

export type AgentResult = {
  outcome: Outcome;
  text: string;
  steps: Step[];
};

export type Turn = AgentResult & { agent: string; loop: number };
