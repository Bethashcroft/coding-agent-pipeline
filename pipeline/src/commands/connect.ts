import Anthropic from "@anthropic-ai/sdk";
import type { SendRequest } from "../agents/types.ts";
import { takeApiKey } from "./takeApiKey.ts";
import { withRetries } from "./withRetries.ts";

export function connectWithKey(environment: NodeJS.ProcessEnv): SendRequest {
  const client = new Anthropic({ apiKey: takeApiKey(environment), maxRetries: 0 });
  return withRetries((request) => client.messages.create(request));
}
