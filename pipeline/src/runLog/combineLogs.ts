import type { RunLog } from "./types.ts";

export function combineLogs(...logs: RunLog[]): RunLog {
  return {
    startTurn: async (turn) => {
      for (const log of logs) await log.startTurn(turn);
    },
    saveStep: async (step) => {
      for (const log of logs) await log.saveStep(step);
    },
    finishTurn: async (outcome) => {
      for (const log of logs) await log.finishTurn(outcome);
    },
    saveChecks: async (loop, checks) => {
      for (const log of logs) await log.saveChecks(loop, checks);
    },
  };
}
