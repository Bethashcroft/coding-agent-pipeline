import type { Pool } from "mysql2/promise";
import type { Checks, TestCounts } from "../checks/types.ts";
import type { SavedCheck } from "./savedRun.ts";
import { insert, inTransaction } from "./writeRows.ts";

type Check = { passed: boolean; output: string; counts?: TestCounts | null };

export async function saveChecks(pool: Pool, taskRunId: number, loop: number, { types, tests }: Checks): Promise<void> {
  const createdAt = new Date();
  await inTransaction(pool, async (connection) => {
    await insert(connection, "check_runs", checkRow(taskRunId, loop, "types", types, createdAt));
    await insert(connection, "check_runs", checkRow(taskRunId, loop, "agent_tests", tests, createdAt));
  });
}

export async function saveHiddenTests(pool: Pool, taskRunId: number, loop: number, tests: Checks["tests"]): Promise<void> {
  await insert(pool, "check_runs", checkRow(taskRunId, loop, "hidden_tests", tests, new Date()));
}

function checkRow(taskRunId: number, loop: number, kind: SavedCheck["kind"], check: Check, createdAt: Date) {
  return {
    task_run_id: taskRunId,
    loop_number: loop,
    kind,
    passed: check.passed,
    passed_count: check.counts?.passed ?? null,
    failed_count: check.counts?.failed ?? null,
    skipped_count: check.counts?.skipped ?? null,
    output: check.output,
    created_at: createdAt,
  };
}
