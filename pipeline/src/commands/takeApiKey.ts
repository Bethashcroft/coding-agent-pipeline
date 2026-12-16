import { SetupError } from "../setupError.ts";

export function takeApiKey(environment: NodeJS.ProcessEnv): string {
  const key = environment.ANTHROPIC_API_KEY?.trim();
  if (!key) throw new SetupError("Copy .env.example to .env and put your Anthropic API key in it.");

  delete environment.ANTHROPIC_API_KEY;
  return key;
}
