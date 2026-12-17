import type { Pool } from "mysql2/promise";
import { listEvalRuns } from "./listEvalRuns.ts";
import { listTaskRuns } from "./listTaskRuns.ts";
import { readEvalRun } from "./readEvalRun.ts";
import { readTaskRun } from "./readTaskRun.ts";
import type { EvalRunSummary, SavedEvalRun, SavedTaskRun, TaskSummary } from "./savedRun.ts";

export type RunReader = {
  listEvalRuns: () => Promise<EvalRunSummary[]>;
  readEvalRun: (id: number) => Promise<SavedEvalRun | null>;
  listTaskRuns: () => Promise<TaskSummary[]>;
  readTaskRun: (id: number) => Promise<SavedTaskRun | null>;
};

export function mysqlRunReader(pool: Pool): RunReader {
  return {
    listEvalRuns: () => listEvalRuns(pool),
    readEvalRun: (id) => readEvalRun(pool, id),
    listTaskRuns: () => listTaskRuns(pool),
    readTaskRun: (id) => readTaskRun(pool, id),
  };
}
