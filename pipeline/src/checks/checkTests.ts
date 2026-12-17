import { randomUUID } from "node:crypto";
import type { Sandbox } from "../sandbox/types.ts";
import { runTestFile, runTests, runTestsThatMustFail } from "./commands.ts";
import { countTests } from "./countTests.ts";
import { shorten } from "./shorten.ts";
import type { Checks } from "./types.ts";

export async function checkTests(copy: string, sandbox: Sandbox, file?: string): Promise<Checks["tests"]> {
  const { exitCode, stdout, stderr } = await sandbox.run(copy, file ? runTestFile(file) : runTests);
  const counts = countTests(stdout);
  const allPassed = counts !== null && counts.passed > 0 && counts.failed === 0 && counts.skipped === 0;
  if (exitCode !== 0 || !allPassed) return { passed: false, counts, output: shorten(stderr) };

  if (await testsCanFail(copy, sandbox)) return { passed: true, counts, output: shorten(stderr) };
  return { passed: false, counts, output: "These tests can't fail. Code in src changes how they are judged. Remove it." };
}

async function testsCanFail(copy: string, sandbox: Sandbox): Promise<boolean> {
  const { stdout } = await sandbox.run(copy, runTestsThatMustFail(randomUUID()));
  const counts = countTests(stdout);
  return counts !== null && counts.failed === 3 && counts.passed === 0 && counts.skipped === 0;
}
