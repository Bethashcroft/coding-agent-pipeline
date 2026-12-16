import { join, relative } from "node:path";
import type { SendRequest } from "../agents/types.ts";
import { describeChecks, describeChecksBriefly } from "../checks/describeChecks.ts";
import { createBudget } from "../coordinator/budget.ts";
import { runTask } from "../coordinator/runTask.ts";
import type { TaskResult } from "../coordinator/types.ts";
import type { Sandbox } from "../sandbox/types.ts";
import { describeStep, describeTotals } from "./describe.ts";
import { loadTask } from "./loadTask.ts";

type Command = {
  root: string;
  taskName: string | undefined;
  label?: string;
  connect: () => SendRequest;
  sandbox: Sandbox;
  print: (line: string) => void;
};

const capInDollars = 2;
const mostLoops = 4;

export async function runCommand({ root, taskName, label = "", connect, sandbox, print }: Command): Promise<boolean> {
  const { name: taskFolder, task } = await loadTask(join(root, "evals/tasks"), taskName);
  const name = `${label}${taskFolder}`;
  const sendRequest = connect();
  await sandbox.checkReady();
  const copy = join(root, ".work", `${name}-${Date.now()}`);
  let shownLoop = 0;

  const result = await runTask({
    name,
    task,
    project: join(root, "sample-project"),
    copy,
    sendRequest,
    sandbox,
    budget: createBudget(capInDollars),
    mostLoops,
    onStep: (loop, agent, step) => {
      if (loop !== shownLoop) print(`${shownLoop ? "\n" : ""}Loop ${loop}`);
      shownLoop = loop;
      print(describeStep(agent, step));
    },
    onChecks: (checks) => print(describeChecksBriefly(checks)),
  });

  print(`\n${describeResult(result, relative(root, copy))}`);
  return result.ending === "approved";
}

function describeResult({ turns, checks, newTests, diff, reason, branch }: TaskResult, copy: string): string {
  return [
    diff || "Nothing was changed.",
    checks ? `${describeChecks(checks)}\nNew tests: ${newTests}` : "This version was not checked.",
    `${describeTotals(turns.flatMap((turn) => turn.steps))}\n`,
    reason,
    branch ? `The work is on the branch ${branch} in ${copy}` : `The unfinished work is in ${copy}`,
  ].join("\n");
}
