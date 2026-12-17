import { expect, test } from "vitest";
import { runTestFile } from "../src/checks/commands.ts";
import { describeChecks } from "../src/checks/describeChecks.ts";
import { runChecks } from "../src/checks/runChecks.ts";
import { scriptedSandbox, testReport } from "./scriptedSandbox.ts";

test("passes when the types are right and every test ran and passed", async () => {
  const checks = await runChecks("copy", scriptedSandbox().sandbox);

  expect(checks).toMatchObject({ passed: true, tests: { counts: { passed: 2, failed: 0, skipped: 0 } } });
  expect(describeChecks(checks)).toBe("Type check: passed\nTests: passed (2 passed, 0 failed, 0 skipped)");
});

test("a type error fails the checks and the tests still run", async () => {
  const { sandbox } = scriptedSandbox({ types: { exitCode: 2, stdout: "src/a.ts(1,1): error TS1" } });
  const checks = await runChecks("copy", sandbox);

  expect(checks).toMatchObject({ passed: false, types: { passed: false }, tests: { passed: true } });
  expect(describeChecks(checks)).toBe(
    "Type check: failed\nsrc/a.ts(1,1): error TS1\n\nTests: passed (2 passed, 0 failed, 0 skipped)",
  );
});

test.each([
  { reason: "a test failed", result: { exitCode: 1, stdout: testReport({ passed: 2, failed: 1 }) } },
  { reason: "a test was skipped", result: { stdout: testReport({ passed: 2, skipped: 1 }) } },
  { reason: "a test is only a plan", result: { stdout: testReport({ passed: 2, todo: 1 }) } },
  { reason: "no test ran", result: { stdout: testReport({}) } },
  { reason: "something broke outside the tests", result: { exitCode: 1, stdout: testReport({ passed: 2 }) } },
  { reason: "there is no report", result: { stdout: "" } },
  { reason: "the report is not a test report", result: { stdout: '{"success":true}' } },
  { reason: "it was stopped", result: { exitCode: null } },
])("the tests do not pass when $reason", async ({ result }) => {
  const checks = await runChecks("copy", scriptedSandbox({ tests: result }).sandbox);

  expect(checks).toMatchObject({ passed: false, types: { passed: true }, tests: { passed: false } });
});

test.each([
  { reason: "one of them passes", mustFail: { stdout: testReport({ passed: 1, failed: 2 }) } },
  { reason: "fewer than three fail", mustFail: { stdout: testReport({ failed: 2 }) } },
  { reason: "they never run", mustFail: { stdout: "" } },
])("the tests do not pass when tests that must fail are tried and $reason", async ({ mustFail }) => {
  const checks = await runChecks("copy", scriptedSandbox({ mustFail }).sandbox);

  expect(checks).toMatchObject({ passed: false, tests: { passed: false, output: expect.stringMatching(/can't fail/) } });
});

test("shows what Vitest said when the tests fail, and counts planned tests as skipped", async () => {
  const tests = { exitCode: 1, stdout: testReport({ passed: 2, failed: 1, skipped: 1, todo: 1 }), stderr: "expected 1 to be 2\n" };
  const checks = await runChecks("copy", scriptedSandbox({ tests }).sandbox);

  expect(describeChecks(checks)).toBe(
    "Type check: passed\nTests: failed (2 passed, 1 failed, 2 skipped)\nexpected 1 to be 2",
  );
});

test("keeps the start and end of very long output, so it can't use up the budget", async () => {
  const types = { exitCode: 1, stdout: `first${"x".repeat(100_000)}last` };
  const checks = await runChecks("copy", scriptedSandbox({ types }).sandbox);

  expect(checks.types.output.length).toBeLessThan(10_000);
  expect(checks.types.output).toMatch(/^first[^]*last$/);
});

test("quotes the test file path in the shell command", () => {
  expect(runTestFile("tests/a.test.ts")).toContain("vitest run 'tests/a.test.ts'");
});
