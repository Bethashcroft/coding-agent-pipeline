import Anthropic from "@anthropic-ai/sdk";
import { expect, test } from "vitest";
import { z } from "zod";
import { runAgent } from "../src/agents/runAgent.ts";
import type { Agent, Step } from "../src/agents/types.ts";
import { createBudget } from "../src/coordinator/budget.ts";
import { defineTool, ToolError } from "../src/tools/tool.ts";
import { scriptedModel } from "./scriptedModel.ts";

const shout = defineTool({
  name: "shout",
  description: "Repeat a word in capitals",
  input: z.object({ word: z.string() }),
  run: async ({ word }) => {
    if (word === "quiet") throw new ToolError("That word can't be shouted");
    if (word === "crash") throw new Error("Broken at C:/private/path");
    return word.toUpperCase();
  },
});

const agent: Agent = {
  name: "shouter",
  model: "claude-opus-5-5",
  effort: "medium",
  instructions: "Shout things.",
  tools: [shout],
  maxCalls: 3,
  maxTokensPerReply: 1000,
};

const shoutCall = (word: string) => ({ toolCalls: [{ name: "shout", input: { word } }] });

test("runs the tools it is asked for and sends every result back in one message", async () => {
  const model = scriptedModel([
    { toolCalls: [{ name: "shout", input: { word: "a" } }, { name: "shout", input: { word: "b" } }] },
    { text: "Done." },
  ]);
  const result = await runAgent(agent, "Shout a and b", model.sendRequest, createBudget(1));

  expect(result).toMatchObject({ outcome: "finished", text: "Done." });
  expect(model.requests[1]?.messages).toEqual([
    { role: "user", content: "Shout a and b" },
    {
      role: "assistant",
      content: [
        { type: "thinking", thinking: "", signature: "signature_1" },
        { type: "tool_use", id: "call_1_0", name: "shout", input: { word: "a" } },
        { type: "tool_use", id: "call_1_1", name: "shout", input: { word: "b" } },
      ],
    },
    {
      role: "user",
      content: [
        { type: "tool_result", tool_use_id: "call_1_0", content: "A", is_error: false },
        { type: "tool_result", tool_use_id: "call_1_1", content: "B", is_error: false },
      ],
    },
  ]);
});

test("keeps the start of the conversation the same so it can be cached", async () => {
  const model = scriptedModel([shoutCall("a"), shoutCall("b"), { text: "Done." }]);
  await runAgent(agent, "Shout a and b", model.sendRequest, createBudget(1));
  const [first, second, third] = model.requests;

  expect(second).toEqual({ ...first, messages: [...first!.messages, ...second!.messages.slice(1)] });
  expect(third).toEqual({ ...second, messages: [...second!.messages, ...third!.messages.slice(3)] });
  expect(model.requests.map((request) => request.messages.length)).toEqual([1, 3, 5]);
});

test("sends only settings the model accepts", async () => {
  const model = scriptedModel([{ text: "Done." }]);
  await runAgent(agent, "Go", model.sendRequest, createBudget(1));

  expect(model.requests[0]).toEqual({
    model: "claude-opus-5-5",
    max_tokens: 1000,
    output_config: { effort: "medium" },
    cache_control: { type: "ephemeral" },
    system: "Shout things.",
    tools: [shout.definition],
    messages: [{ role: "user", content: "Go" }],
  });
});

test.each([
  { call: { name: "shout", input: { word: "quiet" } }, message: /can't be shouted/ },
  { call: { name: "shout", input: {} }, message: /word/ },
  { call: { name: "whisper", input: {} }, message: /no tool called whisper/ },
])("tells the agent when a tool call fails: $message", async ({ call, message }) => {
  const model = scriptedModel([{ toolCalls: [call] }, { text: "Sorry." }]);
  const result = await runAgent(agent, "Go", model.sendRequest, createBudget(1));

  expect(result.outcome).toBe("finished");
  expect(result.steps[0]?.toolCalls[0]).toMatchObject({ failed: true, output: expect.stringMatching(message) });
});

test("asks for a reply in a set format when the agent has one", async () => {
  const replyFormat = { type: "json_schema" as const, schema: { type: "object" } };
  const model = scriptedModel([{ text: "{}" }]);
  await runAgent({ ...agent, replyFormat }, "Go", model.sendRequest, createBudget(1));

  expect(model.requests[0]?.output_config).toEqual({ effort: "medium", format: replyFormat });
});

test("stops with an error on a bug in a tool, still logs the paid step and never sends details to the model", async () => {
  const model = scriptedModel([
    {
      toolCalls: [
        { name: "shout", input: { word: "a" } },
        { name: "shout", input: { word: "crash" } },
      ],
      usage: { output_tokens: 1000 },
    },
  ]);
  const steps: Step[] = [];

  await expect(runAgent(agent, "Go", model.sendRequest, createBudget(1), (step) => void steps.push(step))).rejects.toThrow("Broken");
  expect(model.requests).toHaveLength(1);
  expect(steps).toHaveLength(1);
  expect(steps[0]).toMatchObject({
    stopReason: "tool_use",
    costInDollars: 0.02,
    toolCalls: [{ name: "shout", input: { word: "a" }, output: "A", failed: false }],
  });
});

test("stops at the call limit without running tools on the final call", async () => {
  const model = scriptedModel([shoutCall("a"), shoutCall("b"), shoutCall("crash"), shoutCall("d")]);
  const result = await runAgent(agent, "Go", model.sendRequest, createBudget(1));

  expect(result.outcome).toBe("call_limit");
  expect(model.requests).toHaveLength(3);
  expect(result.steps[2]?.toolCalls).toEqual([]);
});

test("does not make a call the budget can't cover", async () => {
  const model = scriptedModel([{ text: "Done." }]);
  const result = await runAgent(agent, "Go", model.sendRequest, createBudget(0.01));

  expect(result.outcome).toBe("cost_cap");
  expect(model.requests).toHaveLength(0);
});

test("stops between calls once the money runs out", async () => {
  const model = scriptedModel([{ ...shoutCall("a"), usage: { output_tokens: 1000 } }, { text: "Done." }]);
  const budget = createBudget(0.035);
  const result = await runAgent(agent, "Go", model.sendRequest, budget);

  expect(result.outcome).toBe("cost_cap");
  expect(budget.spentInDollars()).toBeCloseTo(0.02, 10);
});

test.each([
  { stopReason: "refusal", outcome: "refused" },
  { stopReason: "max_tokens", outcome: "cut_off" },
  { stopReason: "model_context_window_exceeded", outcome: "cut_off" },
  { stopReason: "pause_turn", outcome: "unexpected_stop" },
] as const)("a reply that ends with $stopReason is $outcome and its tools never run", async (example) => {
  const model = scriptedModel([{ ...shoutCall("crash"), stopReason: example.stopReason }]);
  const result = await runAgent(agent, "Go", model.sendRequest, createBudget(1));

  expect(result.outcome).toBe(example.outcome);
  expect(result.steps).toHaveLength(1);
});

test("keeps the steps already paid for when the API fails", async () => {
  const model = scriptedModel([shoutCall("a")]);
  const result = await runAgent(
    agent,
    "Go",
    async (request) => {
      if (model.requests.length === 1) throw new Anthropic.APIConnectionError({ message: "No connection" });
      return model.sendRequest(request);
    },
    createBudget(1),
  );

  expect(result).toMatchObject({ outcome: "api_error", text: "No connection" });
  expect(result.steps).toHaveLength(1);
});

test("reports each step as it happens, with its cost", async () => {
  const model = scriptedModel([{ ...shoutCall("a"), usage: { output_tokens: 1000 } }, { text: "Done." }]);
  const steps: Step[] = [];
  const result = await runAgent(agent, "Go", model.sendRequest, createBudget(1), async (step) => {
    steps.push(step);
  });

  expect(steps).toEqual(result.steps);
  expect(steps[0]).toMatchObject({
    stopReason: "tool_use",
    costInDollars: 0.02,
    toolCalls: [{ name: "shout", input: { word: "a" }, output: "A", failed: false }],
  });
});
