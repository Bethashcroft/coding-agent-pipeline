import type { Pool, RowDataPacket } from "mysql2/promise";
import { inEval, readTaskSummaries } from "./readTaskSummaries.ts";
import type { SavedEvalRun } from "./savedRun.ts";

export async function readEvalRun(pool: Pool, id: number): Promise<SavedEvalRun | null> {
  const [runs] = await pool.query<RowDataPacket[]>("SELECT * FROM eval_runs WHERE id = ?", [id]);
  const run = runs[0];
  if (!run) return null;

  return { ...evalRunFrom(run), settings: run.settings, taskRuns: await readTaskSummaries(pool, inEval, [id]) };
}

export function evalRunFrom(row: RowDataPacket) {
  return {
    id: row.id as number,
    label: row.label as string,
    codeVersion: row.code_version as string,
    scripted: Boolean(row.scripted),
    ending: row.ending as string | null,
    reason: row.reason as string | null,
    startedAt: row.started_at as Date,
    finishedAt: row.finished_at as Date | null,
  };
}
