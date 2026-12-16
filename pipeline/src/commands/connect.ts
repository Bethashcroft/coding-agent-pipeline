import Anthropic from "@anthropic-ai/sdk";
import type { SendRequest } from "../agents/types.ts";

export function connect(apiKey: string): SendRequest {
  const client = new Anthropic({ apiKey, maxRetries: 0 });
  return (request) => client.messages.create(request);
}
