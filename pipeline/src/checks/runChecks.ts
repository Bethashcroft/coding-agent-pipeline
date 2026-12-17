import type { Sandbox } from "../sandbox/types.ts";
import { checkTests } from "./checkTests.ts";
import { typeCheck } from "./commands.ts";
import { shorten } from "./shorten.ts";
import type { Checks } from "./types.ts";

export async function runChecks(copy: string, sandbox: Sandbox): Promise<Checks> {
  const types = await checkTypes(copy, sandbox);
  const tests = await checkTests(copy, sandbox);
  return { passed: types.passed && tests.passed, types, tests };
}

export async function checkTypes(copy: string, sandbox: Sandbox): Promise<Checks["types"]> {
  const { exitCode, stdout, stderr } = await sandbox.run(copy, typeCheck);
  return { passed: exitCode === 0, output: shorten(`${stdout}${stderr}`) };
}
