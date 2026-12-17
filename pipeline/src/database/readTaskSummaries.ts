import type { Pool, RowDataPacket } from "mysql2/promise";
import type { TaskSummary } from "./savedRun.ts";

const fromModelCalls = "FROM agent_turns a JOIN model_calls m ON m.agent_turn_id = a.id WHERE a.task_run_id = t.id";

const sql = `SELECT t.*,
  h.passed AS hidden_passed, h.passed_count, h.failed_count, h.skipped_count,
  (SELECT COALESCE(MAX(a.loop_number), 0) FROM agent_turns a WHERE a.task_run_id = t.id) AS loops,
  (SELECT COALESCE(SUM(m.input_tokens + m.cache_write_tokens + m.cache_read_tokens + m.output_tokens), 0) ${fromModelCalls}) AS tokens,
  (SELECT COALESCE(SUM(m.cost_in_dollars), 0) ${fromModelCalls}) AS cost
FROM task_runs t
LEFT JOIN check_runs h ON h.task_run_id = t.id AND h.kind = 'hidden_tests'`;

export const inEval = "WHERE t.eval_run_id = ? ORDER BY t.id";
export const inAnyEval = "WHERE t.eval_run_id IS NOT NULL ORDER BY t.id";
export const outsideEvals = "WHERE t.eval_run_id IS NULL ORDER BY t.id DESC";

export async function readTaskSummaries(pool: Pool, where: string, values: unknown[] = []): Promise<TaskSummary[]> {
  const [rows] = await pool.query<RowDataPacket[]>(`${sql} ${where}`, values);
  return rows.map(taskSummaryFrom);
}

function taskSummaryFrom(row: RowDataPacket): TaskSummary {
  const hiddenTests = row.hidden_passed === null ? null : { passed: Boolean(row.hidden_passed), counts: countsFrom(row) };
  return {
    id: row.id,
    evalRunId: row.eval_run_id,
    task: row.task,
    scripted: Boolean(row.scripted),
    ending: row.ending,
    reason: row.reason,
    passed: row.ending === "approved" && hiddenTests?.passed === true,
    hiddenTests,
    loops: Number(row.loops),
    tokens: Number(row.tokens),
    costInDollars: Number(row.cost),
    startedAt: row.started_at,
    finishedAt: row.finished_at,
  };
}

function countsFrom(row: RowDataPacket) {
  if (row.passed_count === null) return null;
  return { passed: row.passed_count, failed: row.failed_count, skipped: row.skipped_count };
}
