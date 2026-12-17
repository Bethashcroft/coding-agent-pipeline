import { describeChecks } from "../checks/describeChecks.ts";
import type { TaskResult } from "../coordinator/types.ts";
import { describeTotals } from "./describe.ts";

export function describeResult({ turns, checks, newTests, diff, reason, branch }: TaskResult, copy: string): string {
  return [
    diff || "Nothing was changed.",
    checks ? `${describeChecks(checks)}\nNew tests: ${newTests}` : "This version was not checked.",
    `${describeTotals(turns.flatMap((turn) => turn.steps))}\n`,
    reason,
    branch ? `The work is on the branch ${branch} in ${copy}` : `The unfinished work is in ${copy}`,
  ].join("\n");
}
