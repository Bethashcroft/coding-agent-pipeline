import type { Pool, RowDataPacket } from "mysql2/promise";
import { readTurns } from "./readTurns.ts";
import type { SavedCheck, SavedTaskRun } from "./savedRun.ts";

export async function readTaskRun(pool: Pool, id: number): Promise<SavedTaskRun | null> {
  const [runs] = await pool.query<RowDataPacket[]>("SELECT * FROM task_runs WHERE id = ?", [id]);
  const run = runs[0];
  if (!run) return null;

  return {
    id: run.id,
    evalRunId: run.eval_run_id,
    task: run.task,
    scripted: Boolean(run.scripted),
    ending: run.ending,
    reason: run.reason,
    branch: run.branch,
    diff: run.diff,
    startedAt: run.started_at,
    finishedAt: run.finished_at,
    turns: await readTurns(pool, id),
    checks: await readChecks(pool, id),
  };
}

async function readChecks(pool: Pool, taskRunId: number): Promise<SavedCheck[]> {
  const sql = "SELECT * FROM check_runs WHERE task_run_id = ? ORDER BY id";
  const [rows] = await pool.query<RowDataPacket[]>(sql, [taskRunId]);
  return rows.map((row) => ({
    loop: row.loop_number,
    kind: row.kind,
    passed: Boolean(row.passed),
    counts: row.passed_count === null ? null : { passed: row.passed_count, failed: row.failed_count, skipped: row.skipped_count },
    output: row.output,
  }));
}
