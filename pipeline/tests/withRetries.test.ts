import Anthropic from "@anthropic-ai/sdk";
import { expect, test } from "vitest";
import { withRetries } from "../src/commands/withRetries.ts";
import { scriptedModel } from "./scriptedModel.ts";

const request = { model: "claude-opus-5-5", max_tokens: 1, messages: [] };

function apiError(status: number, headers: Record<string, string> = {}) {
  return Anthropic.APIError.generate(status, {}, "Busy", new Headers(headers));
}

async function sendThrough(errors: Error[]) {
  const model = scriptedModel([{ text: "Done." }]);
  const waits: number[] = [];
  let calls = 0;
  const send = withRetries(
    async (sent) => {
      const error = errors[calls];
      calls += 1;
      if (error) throw error;
      return model.sendRequest(sent);
    },
    async (seconds) => void waits.push(seconds),
  );
  const result = await send(request).then((reply) => reply.stop_reason, (error) => error);
  return { result, waits, calls };
}

test("waits longer each time Claude is busy, then carries on", async () => {
  const { result, waits } = await sendThrough([apiError(529), apiError(500), apiError(429)]);

  expect(result).toBe("end_turn");
  expect(waits).toEqual([5, 10, 20]);
});

test("waits as long as it is told to, up to a minute", async () => {
  const errors = [apiError(429, { "retry-after": "7" }), apiError(429, { "retry-after": "3600" })];

  expect((await sendThrough(errors)).waits).toEqual([7, 60]);
});

test("gives up after four tries", async () => {
  const errors = Array.from({ length: 9 }, () => apiError(529));
  const { result, calls } = await sendThrough(errors);

  expect(result).toBeInstanceOf(Anthropic.APIError);
  expect(calls).toBe(4);
});

test.each([
  { problem: "a lost connection, which may have been charged for", error: new Anthropic.APIConnectionError({ message: "Lost" }) },
  { problem: "a timeout on their side, which may have been charged for", error: apiError(504) },
  { problem: "a bad request", error: apiError(400) },
  { problem: "a rejected key", error: apiError(401) },
  { problem: "a bug", error: new Error("Bug") },
])("does not send again after $problem", async ({ error }) => {
  const { result, waits, calls } = await sendThrough([error]);

  expect(result).toBe(error);
  expect({ waits, calls }).toEqual({ waits: [], calls: 1 });
});
