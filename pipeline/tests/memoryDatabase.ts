import type { TaskResult } from "../src/coordinator/types.ts";
import type { Database } from "../src/database/types.ts";
import { type LogEvent, memoryLog } from "./memoryLog.ts";

type SavedRun = {
  task: string;
  scripted: boolean;
  events: LogEvent[];
  result?: TaskResult;
  failure?: string;
};

export function memoryDatabase() {
  const runs: SavedRun[] = [];
  let closed = false;

  const database: Database = {
    startTaskRun: async ({ task, scripted }) => {
      const run: SavedRun = { task, scripted, events: [] };
      runs.push(run);
      return {
        id: runs.length,
        log: memoryLog(run.events),
        finish: async (result) => {
          run.result = result;
        },
        fail: async (reason) => {
          run.failure = reason;
        },
      };
    },
    close: async () => {
      closed = true;
    },
  };

  return { database, runs, isClosed: () => closed };
}
