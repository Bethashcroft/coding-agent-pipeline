import type { Pool } from "mysql2/promise";
import { mysqlRunLog } from "./mysqlRunLog.ts";
import { saveHiddenTests } from "./saveChecks.ts";
import type { Database } from "./types.ts";
import { insert, update } from "./writeRows.ts";

export function mysqlDatabase(pool: Pool): Database {
  return {
    startEvalRun: async ({ label, codeVersion, settings, scripted }) => {
      const row = { label, code_version: codeVersion, settings: JSON.stringify(settings), scripted, started_at: new Date() };
      const id = await insert(pool, "eval_runs", row);
      return {
        id,
        finish: (ending, reason) => update(pool, "eval_runs", id, { ending, reason, finished_at: new Date() }),
      };
    },
    startTaskRun: async ({ task, scripted, evalRunId }) => {
      const id = await insert(pool, "task_runs", { eval_run_id: evalRunId ?? null, task, scripted, started_at: new Date() });
      return {
        id,
        log: mysqlRunLog(pool, id),
        saveHiddenTests: (loop, tests) => saveHiddenTests(pool, id, loop, tests),
        finish: ({ ending, reason, branch, diff }) =>
          update(pool, "task_runs", id, { ending, reason, branch, diff, finished_at: new Date() }),
        fail: (reason) => update(pool, "task_runs", id, { ending: "error", reason, finished_at: new Date() }),
      };
    },
    close: () => pool.end(),
  };
}
