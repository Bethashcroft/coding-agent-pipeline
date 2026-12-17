import { createReviewer } from "../agents/reviewer.ts";
import { createTester } from "../agents/tester.ts";
import { createWriter } from "../agents/writer.ts";
import type { Sandbox } from "../sandbox/types.ts";
import { capPerEvalInDollars, capPerTaskInDollars, mostLoops } from "../settings.ts";
import type { EvalTask } from "./types.ts";

export function evalSettings(tasks: EvalTask[], sandbox: Sandbox) {
  const team = [createWriter(""), createTester("", sandbox), createReviewer("")];

  return {
    tasks: tasks.map((task) => task.name),
    mostLoops,
    capPerTaskInDollars,
    capPerEvalInDollars,
    agents: team.map(({ name, model, effort, maxCalls, maxTokensPerReply }) => ({ name, model, effort, maxCalls, maxTokensPerReply })),
  };
}
