import type { Pool, RowDataPacket } from "mysql2/promise";
import { evalRunFrom } from "./readEvalRun.ts";
import { inAnyEval, readTaskSummaries } from "./readTaskSummaries.ts";
import type { EvalRunSummary, TaskSummary } from "./savedRun.ts";

export async function listEvalRuns(pool: Pool): Promise<EvalRunSummary[]> {
  const [runs] = await pool.query<RowDataPacket[]>("SELECT * FROM eval_runs ORDER BY id DESC");
  const tasks = await readTaskSummaries(pool, inAnyEval);
  return runs.map((run) => summarise(run, tasks.filter((task) => task.evalRunId === run.id)));
}

function summarise(run: RowDataPacket, tasks: TaskSummary[]): EvalRunSummary {
  const planned = (run.settings as { tasks?: unknown } | null)?.tasks;
  return {
    ...evalRunFrom(run),
    plannedTasks: Array.isArray(planned) ? planned.length : tasks.length,
    tasksRun: tasks.length,
    tasksPassed: tasks.filter((task) => task.passed).length,
    tokens: tasks.reduce((sum, task) => sum + task.tokens, 0),
    costInDollars: tasks.reduce((sum, task) => sum + task.costInDollars, 0),
  };
}
