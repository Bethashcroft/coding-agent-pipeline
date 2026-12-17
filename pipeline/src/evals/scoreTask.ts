import { randomUUID } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { checkTests } from "../checks/checkTests.ts";
import { checkTypes } from "../checks/runChecks.ts";
import type { Checks } from "../checks/types.ts";
import type { Sandbox } from "../sandbox/types.ts";
import { createCopy } from "../workspace/createCopy.ts";
import type { EvalTask } from "./types.ts";

export async function scoreTask(work: string, scoring: string, task: EvalTask, sandbox: Sandbox): Promise<Checks["tests"]> {
  await createCopy(work, scoring);
  try {
    const file = `tests/${randomUUID()}.test.ts`;
    await mkdir(join(scoring, "tests"), { recursive: true });
    await writeFile(join(scoring, file), task.hiddenTests);

    const types = await checkTypes(scoring, sandbox);
    if (!types.passed) return { passed: false, counts: null, output: types.output };

    const tests = await checkTests(scoring, sandbox, file);
    const passed = tests.counts?.passed ?? 0;
    if (!tests.passed || passed === task.expectedTests) return tests;
    return { ...tests, passed: false, output: `Expected ${task.expectedTests} hidden tests to pass. ${passed} did.` };
  } finally {
    await rm(scoring, { recursive: true, force: true, maxRetries: 5 }).catch(() => {});
  }
}
