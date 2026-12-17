import { describeChecks } from "../checks/describeChecks.ts";
import { runChecks } from "../checks/runChecks.ts";
import { SetupError } from "../setupError.ts";
import { commitWork, validTaskName } from "../workspace/commitWork.ts";
import { createCopy } from "../workspace/createCopy.ts";
import { showDiff } from "../workspace/showDiff.ts";
import { runLoops } from "./runLoops.ts";
import type { TaskResult, TaskRun } from "./types.ts";

export async function runTask(run: TaskRun): Promise<TaskResult> {
  if (!validTaskName(run.name)) throw new SetupError(`Task name "${run.name}" is not a valid branch name.`);

  await createCopy(run.project, run.copy);
  const result = await runLoops(run, await countTestsAtStart(run));
  const diff = await showDiff(run.copy);
  const branch = result.ending === "approved" ? await commitWork(run.copy, run.name) : null;
  return { ...result, diff, branch };
}

async function countTestsAtStart({ copy, sandbox, log }: TaskRun): Promise<number> {
  const checks = await runChecks(copy, sandbox);
  await log.saveChecks(0, checks);
  if (checks.passed) return checks.tests.counts?.passed ?? 0;
  throw new SetupError(`The project fails its checks before any change is made.\n${describeChecks(checks)}`);
}
