import { runAgent } from "../agents/runAgent.ts";
import { createTester, describeWorkToTest } from "../agents/tester.ts";
import type { Agent, SendRequest, Step, Turn } from "../agents/types.ts";
import { createWriter } from "../agents/writer.ts";
import { describeChecks } from "../checks/describeChecks.ts";
import { runChecks } from "../checks/runChecks.ts";
import type { Checks } from "../checks/types.ts";
import type { Sandbox } from "../sandbox/types.ts";
import { SetupError } from "../setupError.ts";
import { createCopy } from "../workspace/createCopy.ts";
import { showDiff } from "../workspace/showDiff.ts";
import type { Budget } from "./budget.ts";

export type TaskRun = {
  task: string;
  project: string;
  copy: string;
  sendRequest: SendRequest;
  sandbox: Sandbox;
  budget: Budget;
  onStep?: (agent: string, step: Step) => void;
};

export type TaskResult = {
  succeeded: boolean;
  turns: Turn[];
  checks: Checks | null;
  newTests: number;
  diff: string;
};

export async function runTask(run: TaskRun): Promise<TaskResult> {
  const { task, copy, sandbox } = run;
  await createCopy(run.project, copy);
  const testsAtStart = await countPassingTests(copy, sandbox);

  const writer = await takeTurn(run, createWriter(copy), task);
  const change = await showDiff(copy);
  if (writer.outcome !== "finished" || change === "") {
    return { succeeded: false, turns: [writer], checks: null, newTests: 0, diff: change };
  }

  const tester = await takeTurn(run, createTester(copy, sandbox), describeWorkToTest(task, change));
  const checks = await runChecks(copy, sandbox);
  const newTests = (checks.tests.counts?.passed ?? 0) - testsAtStart;
  const succeeded = tester.outcome === "finished" && checks.passed && newTests > 0;
  return { succeeded, turns: [writer, tester], checks, newTests, diff: await showDiff(copy) };
}

async function countPassingTests(copy: string, sandbox: Sandbox): Promise<number> {
  const checks = await runChecks(copy, sandbox);
  if (checks.passed) return checks.tests.counts?.passed ?? 0;
  throw new SetupError(`The project fails its checks before any change is made.\n${describeChecks(checks)}`);
}

async function takeTurn(run: TaskRun, agent: Agent, work: string): Promise<Turn> {
  const onStep = (step: Step) => run.onStep?.(agent.name, step);
  const result = await runAgent(agent, work, run.sendRequest, run.budget, onStep);
  return { agent: agent.name, ...result };
}
