import type { Pool, RowDataPacket } from "mysql2/promise";
import type { SavedEvalRun } from "./savedRun.ts";

export async function readEvalRun(pool: Pool, id: number): Promise<SavedEvalRun | null> {
  const [runs] = await pool.query<RowDataPacket[]>("SELECT * FROM eval_runs WHERE id = ?", [id]);
  const run = runs[0];
  if (!run) return null;

  const sql = "SELECT id, task, ending FROM task_runs WHERE eval_run_id = ? ORDER BY id";
  const [taskRuns] = await pool.query<RowDataPacket[]>(sql, [id]);
  return {
    id: run.id,
    label: run.label,
    codeVersion: run.code_version,
    settings: run.settings,
    scripted: Boolean(run.scripted),
    ending: run.ending,
    reason: run.reason,
    startedAt: run.started_at,
    finishedAt: run.finished_at,
    taskRuns: taskRuns.map((row) => ({ id: row.id, task: row.task, ending: row.ending })),
  };
}
