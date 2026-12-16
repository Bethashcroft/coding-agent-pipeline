import { setTimeout } from "node:timers/promises";
import type Anthropic from "@anthropic-ai/sdk";
import type { ModelRequest, SendRequest } from "../agents/types.ts";

export type ScriptedReply = string | ScriptedToolCall[] | ((lastToolResult: string) => ScriptedToolCall[]);

type ScriptedToolCall = { name: string; input: unknown };

export function scriptedReplies(replies: ScriptedReply[], secondsBetweenReplies: number): SendRequest {
  let sent = 0;

  return async (request) => {
    await setTimeout(secondsBetweenReplies * 1000);
    const reply = replies[sent];
    if (!reply) throw new Error("The demo has run out of replies");
    sent += 1;

    const content = typeof reply === "function" ? reply(lastToolResult(request)) : reply;
    return createMessage(request.model, `demo_${sent}`, content);
  };
}

function createMessage(model: string, id: string, content: string | ScriptedToolCall[]): Anthropic.Message {
  const isText = typeof content === "string";
  const message = {
    id,
    type: "message",
    role: "assistant",
    model,
    content: isText
      ? [{ type: "text", text: content, citations: null }]
      : content.map((call, index) => ({ type: "tool_use", id: `${id}_${index}`, ...call })),
    stop_reason: isText ? "end_turn" : "tool_use",
    stop_sequence: null,
    usage: { input_tokens: 0, output_tokens: 0, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 },
  };
  return message as unknown as Anthropic.Message;
}

function lastToolResult({ messages }: ModelRequest): string {
  const content = messages.at(-1)?.content;
  const block = Array.isArray(content) ? content.at(-1) : undefined;
  return block?.type === "tool_result" && typeof block.content === "string" ? block.content : "";
}
