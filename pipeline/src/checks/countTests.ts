import { z } from "zod";
import { readJson } from "../readJson.ts";
import type { TestCounts } from "./types.ts";

const report = z.object({
  numPassedTests: z.number(),
  numFailedTests: z.number(),
  numPendingTests: z.number(),
  numTodoTests: z.number(),
});

export function countTests(json: string): TestCounts | null {
  const result = readJson(json, report);
  if (!result) return null;

  const { numPassedTests, numFailedTests, numPendingTests, numTodoTests } = result;
  return { passed: numPassedTests, failed: numFailedTests, skipped: numPendingTests + numTodoTests };
}
