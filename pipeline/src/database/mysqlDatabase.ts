import type { Pool } from "mysql2/promise";
import { mysqlRunLog } from "./mysqlRunLog.ts";
import type { Database } from "./types.ts";
import { insert, update } from "./writeRows.ts";

export function mysqlDatabase(pool: Pool): Database {
  return {
    startTaskRun: async ({ task, scripted }) => {
      const id = await insert(pool, "task_runs", { task, scripted, started_at: new Date() });
      return {
        id,
        log: mysqlRunLog(pool, id),
        finish: ({ ending, reason, branch, diff }) =>
          update(pool, "task_runs", id, { ending, reason, branch, diff, finished_at: new Date() }),
        fail: (reason) => update(pool, "task_runs", id, { ending: "error", reason, finished_at: new Date() }),
      };
    },
    close: () => pool.end(),
  };
}
