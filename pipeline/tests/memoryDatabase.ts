import type { Checks } from "../src/checks/types.ts";
import type { TaskResult } from "../src/coordinator/types.ts";
import type { Database, EvalDetails } from "../src/database/types.ts";
import { type LogEvent, memoryLog } from "./memoryLog.ts";

type SavedRun = {
  task: string;
  scripted: boolean;
  evalRunId?: number;
  events: LogEvent[];
  hiddenTests?: { loop: number; tests: Checks["tests"] };
  result?: TaskResult;
  failure?: string;
};

type SavedEval = EvalDetails & { ending?: string; reason?: string };

export function memoryDatabase() {
  const runs: SavedRun[] = [];
  const evalRuns: SavedEval[] = [];
  let closed = false;

  const database: Database = {
    startEvalRun: async (details) => {
      const evalRun: SavedEval = { ...details };
      evalRuns.push(evalRun);
      return {
        id: evalRuns.length,
        finish: async (ending, reason) => {
          Object.assign(evalRun, { ending, reason });
        },
      };
    },
    startTaskRun: async ({ task, scripted, evalRunId }) => {
      const run: SavedRun = { task, scripted, events: [], ...(evalRunId && { evalRunId }) };
      runs.push(run);
      return {
        id: runs.length,
        log: memoryLog(run.events),
        saveHiddenTests: async (loop, tests) => {
          run.hiddenTests = { loop, tests };
        },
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

  return { database, runs, evalRuns, isClosed: () => closed };
}
