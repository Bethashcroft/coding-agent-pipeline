import type { Pool } from "mysql2/promise";
import { outsideEvals, readTaskSummaries } from "./readTaskSummaries.ts";
import type { TaskSummary } from "./savedRun.ts";

export async function listTaskRuns(pool: Pool): Promise<TaskSummary[]> {
  return readTaskSummaries(pool, outsideEvals);
}
