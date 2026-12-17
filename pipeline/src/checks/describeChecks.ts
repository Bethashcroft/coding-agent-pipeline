import type { Checks } from "./types.ts";

type Check = { passed: boolean; output: string };

export function describeChecks({ types, tests }: Checks): string {
  return `Type check: ${describe(types)}${types.passed ? "" : "\n"}\n${describeTests("Tests", tests)}`;
}

export function describeTests(title: string, tests: Checks["tests"]): string {
  return `${title}: ${describe(tests, describeCounts(tests))}`;
}

export function describeChecksBriefly({ types, tests }: Checks): string {
  return `checks: types ${passedOrFailed(types)}, tests ${passedOrFailed(tests)}${describeCounts(tests)}`;
}

function describe(check: Check, counts = ""): string {
  return `${passedOrFailed(check)}${counts}${check.passed ? "" : `\n${check.output}`}`;
}

function passedOrFailed(check: Check): string {
  return check.passed ? "passed" : "failed";
}

function describeCounts({ counts }: Checks["tests"]): string {
  return counts ? ` (${counts.passed} passed, ${counts.failed} failed, ${counts.skipped} skipped)` : "";
}
