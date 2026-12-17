import Anthropic from "@anthropic-ai/sdk";
import type { Budget } from "../coordinator/budget.ts";
import { costInDollars, highestCostInDollars } from "../coordinator/cost.ts";
import { millisecondsSince } from "../millisecondsSince.ts";
import { runTools } from "./runTools.ts";
import type { Agent, AgentResult, ModelRequest, Outcome, SendRequest, Step, ToolCall } from "./types.ts";

const outcomes: Partial<Record<Anthropic.StopReason, Outcome>> = {
  end_turn: "finished",
  refusal: "refused",
  max_tokens: "cut_off",
  model_context_window_exceeded: "cut_off",
};

export async function runAgent(
  agent: Agent,
  task: string,
  sendRequest: SendRequest,
  budget: Budget,
  onStep: (step: Step) => Promise<void> | void = () => {},
): Promise<AgentResult> {
  const messages: Anthropic.MessageParam[] = [{ role: "user", content: task }];
  const steps: Step[] = [];

  while (steps.length < agent.maxCalls) {
    const request = buildRequest(agent, messages);
    if (!budget.covers(highestCostInDollars(request))) return { outcome: "cost_cap", text: "", steps };

    const started = performance.now();
    const reply = await sendRequest(request).catch(apiError);
    if (reply instanceof Anthropic.APIError) return { outcome: "api_error", text: reply.message, steps };

    const step = createStep(agent, reply, budget, millisecondsSince(started));
    const canRunTools = reply.stop_reason === "tool_use" && steps.length + 1 < agent.maxCalls;
    if (canRunTools) await runStepTools(agent, reply, step, onStep);
    steps.push(step);
    await onStep(step);
    if (reply.stop_reason !== "tool_use") return { outcome: outcomeOf(reply), text: step.text, steps };
    if (!canRunTools) return { outcome: "call_limit", text: "", steps };

    messages.push({ role: "assistant", content: reply.content }, toolResults(step.toolCalls));
  }

  return { outcome: "call_limit", text: "", steps };
}

function buildRequest(agent: Agent, messages: Anthropic.MessageParam[]): ModelRequest {
  return {
    model: agent.model,
    max_tokens: agent.maxTokensPerReply,
    output_config: { effort: agent.effort, ...(agent.replyFormat && { format: agent.replyFormat }) },
    cache_control: { type: "ephemeral" },
    system: agent.instructions,
    tools: agent.tools.map((tool) => tool.definition),
    messages,
  };
}

function apiError(error: unknown) {
  if (error instanceof Anthropic.APIError) return error;
  throw error;
}

function createStep(agent: Agent, reply: Anthropic.Message, budget: Budget, durationMs: number): Step {
  const cost = costInDollars(agent.model, reply.usage);
  budget.spend(cost);

  return {
    text: textOf(reply),
    stopReason: reply.stop_reason,
    toolCalls: [],
    usage: reply.usage,
    costInDollars: cost,
    durationMs,
  };
}

async function runStepTools(
  agent: Agent,
  reply: Anthropic.Message,
  step: Step,
  onStep: (step: Step) => Promise<void> | void,
): Promise<void> {
  try {
    await runTools(agent.tools, reply.content, step.toolCalls);
  } catch (error) {
    await Promise.resolve().then(() => onStep(step)).catch(() => {});
    throw error;
  }
}

function textOf(reply: Anthropic.Message): string {
  return reply.content.flatMap((block) => (block.type === "text" ? [block.text] : [])).join("\n");
}

function outcomeOf(reply: Anthropic.Message): Outcome {
  return (reply.stop_reason && outcomes[reply.stop_reason]) ?? "unexpected_stop";
}

function toolResults(calls: ToolCall[]): Anthropic.MessageParam {
  return {
    role: "user",
    content: calls.map((call) => ({
      type: "tool_result",
      tool_use_id: call.id,
      content: call.output,
      is_error: call.failed,
    })),
  };
}
