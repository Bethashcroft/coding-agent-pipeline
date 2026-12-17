import type { Pool } from "mysql2/promise";
import type { RunLog } from "../runLog/types.ts";
import { saveChecks } from "./saveChecks.ts";
import { saveStep } from "./saveStep.ts";
import { insert, update } from "./writeRows.ts";

export function mysqlRunLog(pool: Pool, taskRunId: number): RunLog {
  let turnId = 0;
  let steps = 0;

  return {
    startTurn: async ({ loop, agent, model, instructions, handoff }) => {
      turnId = await insert(pool, "agent_turns", {
        task_run_id: taskRunId,
        loop_number: loop,
        agent,
        model,
        instructions,
        handoff: JSON.stringify(Object.entries(handoff)),
        started_at: new Date(),
      });
      steps = 0;
    },
    saveStep: async (step) => {
      steps += 1;
      await saveStep(pool, turnId, steps, step);
    },
    finishTurn: (outcome) => update(pool, "agent_turns", turnId, { outcome, finished_at: new Date() }),
    saveChecks: (loop, checks) => saveChecks(pool, taskRunId, loop, checks),
  };
}
