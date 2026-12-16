import type { Checks, TestCounts } from "./types.ts";

export function describeChecks({ types, tests }: Checks): string {
  const typeLines = `Type check: ${describe(types)}${types.passed ? "" : "\n"}`;
  const counts = tests.counts ? ` (${describeCounts(tests.counts)})` : "";
  return `${typeLines}\nTests: ${describe(tests, counts)}`;
}

function describe(check: { passed: boolean; output: string }, counts = ""): string {
  return check.passed ? `passed${counts}` : `failed${counts}\n${check.output}`;
}

function describeCounts({ passed, failed, skipped }: TestCounts): string {
  return `${passed} passed, ${failed} failed, ${skipped} skipped`;
}
