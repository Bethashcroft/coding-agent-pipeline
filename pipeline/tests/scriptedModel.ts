import type Anthropic from "@anthropic-ai/sdk";
import type { ModelRequest, SendRequest } from "../src/agents/types.ts";

export type Reply = {
  stopReason?: Anthropic.StopReason;
  text?: string;
  toolCalls?: { name: string; input: unknown }[];
  usage?: Partial<Anthropic.Usage>;
};

export const approval: Reply = { text: JSON.stringify({ summary: "Good.", comments: [] }) };

export function sendBack(...comments: { for: "writer" | "tester"; file: string; comment: string }[]): Reply {
  return { text: JSON.stringify({ summary: "Not yet.", comments }) };
}

export function scriptedModel(replies: Reply[]) {
  const requests: ModelRequest[] = [];

  const sendRequest: SendRequest = async (request) => {
    const reply = replies[requests.length];
    requests.push(structuredClone(request));
    if (!reply) throw new Error("The script has no more replies");
    return messageFrom(reply, requests.length);
  };

  return { requests, sendRequest };
}

function messageFrom(reply: Reply, callNumber: number): Anthropic.Message {
  const toolCalls = reply.toolCalls ?? [];
  const content = [
    { type: "thinking", thinking: "", signature: `signature_${callNumber}` },
    ...(reply.text ? [{ type: "text", text: reply.text, citations: null }] : []),
    ...toolCalls.map((call, index) => ({ type: "tool_use", id: `call_${callNumber}_${index}`, ...call })),
  ];

  return {
    id: `message_${callNumber}`,
    type: "message",
    role: "assistant",
    model: "claude-opus-5-5",
    content,
    stop_reason: reply.stopReason ?? (toolCalls.length > 0 ? "tool_use" : "end_turn"),
    stop_sequence: null,
    usage: {
      input_tokens: 0,
      output_tokens: 0,
      cache_creation_input_tokens: 0,
      cache_read_input_tokens: 0,
      ...reply.usage,
    },
  } as unknown as Anthropic.Message;
}
