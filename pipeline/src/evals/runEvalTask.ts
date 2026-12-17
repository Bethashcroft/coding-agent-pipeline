import { relative } from "node:path";
import type { Turn } from "../agents/types.ts";
import { describeTests } from "../checks/describeChecks.ts";
import { describeResult } from "../commands/describeResult.ts";
import { runSavedTask, type SavedTask, saveCrash } from "../commands/runSavedTask.ts";
import { millisecondsSince } from "../millisecondsSince.ts";
import { scoreTask } from "./scoreTask.ts";
import type { EvalTask, Score } from "./types.ts";

export type EvalTaskRun = Omit<SavedTask, "taskName" | "task"> & { task: EvalTask };

export async function runEvalTask(run: EvalTaskRun): Promise<Score> {
  const startedAt = performance.now();
  const { result, record, copy } = await runSavedTask({ ...run, taskName: run.task.name, task: run.task.task });
  const hidden = await scoreTask(copy, `${copy}-hidden`, run.task, run.sandbox).catch((error) => saveCrash(record, error, run));

  run.print(`\n${describeResult(result, relative(run.root, copy))}\n${describeTests("Hidden tests", hidden)}`);
  await record.saveHiddenTests(result.loops, hidden);
  await record.finish(result);

  return {
    task: run.task.name,
    passed: result.ending === "approved" && hidden.passed,
    hidden,
    expectedTests: run.task.expectedTests,
    loops: result.loops,
    tokens: countTokens(result.turns),
    costInDollars: run.budget.spentInDollars(),
    durationMs: millisecondsSince(startedAt),
  };
}

function countTokens(turns: Turn[]): number {
  return turns
    .flatMap((turn) => turn.steps)
    .reduce((sum, { usage }) => sum + usage.input_tokens + usage.output_tokens + (usage.cache_creation_input_tokens ?? 0) + (usage.cache_read_input_tokens ?? 0), 0);
}
