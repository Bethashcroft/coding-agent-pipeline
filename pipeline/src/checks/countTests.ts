import { z } from "zod";
import type { TestCounts } from "./types.ts";

const report = z.object({
  numPassedTests: z.number(),
  numFailedTests: z.number(),
  numPendingTests: z.number(),
  numTodoTests: z.number(),
});

export function countTests(json: string): TestCounts | null {
  const result = report.safeParse(parse(json));
  if (!result.success) return null;

  const { numPassedTests, numFailedTests, numPendingTests, numTodoTests } = result.data;
  return { passed: numPassedTests, failed: numFailedTests, skipped: numPendingTests + numTodoTests };
}

function parse(json: string): unknown {
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}
