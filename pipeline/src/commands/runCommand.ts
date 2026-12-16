import { join, relative } from "node:path";
import { describeChecks } from "../checks/describeChecks.ts";
import { createBudget } from "../coordinator/budget.ts";
import { runTask, type TaskResult } from "../coordinator/runTask.ts";
import type { Sandbox } from "../sandbox/types.ts";
import { connect } from "./connect.ts";
import { describeStep, describeTotals, describeTurn } from "./describe.ts";
import { loadTask } from "./loadTask.ts";
import { takeApiKey } from "./takeApiKey.ts";

type Command = {
  root: string;
  taskName: string | undefined;
  environment: NodeJS.ProcessEnv;
  sandbox: Sandbox;
  print: (line: string) => void;
};

const capInDollars = 2;

export async function runCommand({ root, taskName, environment, sandbox, print }: Command): Promise<boolean> {
  const task = await loadTask(join(root, "evals/tasks"), taskName);
  const sendRequest = connect(takeApiKey(environment));
  await sandbox.checkReady();
  const copy = join(root, ".work", `${taskName}-${Date.now()}`);

  const result = await runTask({
    task,
    project: join(root, "sample-project"),
    copy,
    sendRequest,
    sandbox,
    budget: createBudget(capInDollars),
    onStep: (agent, step) => print(describeStep(agent, step)),
  });

  print(`\n${describeResult(result)}\nCopy: ${relative(root, copy)}`);
  return result.succeeded;
}

function describeResult({ turns, checks, newTests, diff }: TaskResult): string {
  return [
    diff || "Nothing was changed.",
    checks ? `${describeChecks(checks)}\nNew tests: ${newTests}` : "The checks were not run.",
    ...turns.map(describeTurn),
    describeTotals(turns.flatMap((turn) => turn.steps)),
  ].join("\n");
}
