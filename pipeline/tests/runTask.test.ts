import { join } from "node:path";
import { expect, test } from "vitest";
import { createBudget } from "../src/coordinator/budget.ts";
import { runTask } from "../src/coordinator/runTask.ts";
import { scriptedModel } from "./scriptedModel.ts";
import { scriptedSandbox, testReport } from "./scriptedSandbox.ts";
import { temporaryFolder } from "./temporaryFolder.ts";

type Replies = Parameters<typeof scriptedModel>[0];

const write = (path: string, content = "export const free = 1;\n") => ({ name: "write_file", input: { path, content } });
const writerAddsRule = [
  { toolCalls: [write("src/rules/free.ts")], usage: { output_tokens: 1000 } },
  { text: "Added the rule. It is perfect." },
];

async function run(replies: Replies, { sandbox, rounds } = scriptedSandbox(), model = scriptedModel(replies)) {
  const budget = createBudget(2);
  const steps: string[] = [];
  const result = await runTask({
    task: "Add a rule",
    project: join(import.meta.dirname, "../../sample-project"),
    copy: join(await temporaryFolder(), "copy"),
    sendRequest: model.sendRequest,
    sandbox,
    budget,
    onStep: (agent) => steps.push(agent),
  });
  return { ...result, requests: model.requests, rounds, budget, steps };
}

test("the writer writes the code, the tester writes the tests, and both end up in the diff", async () => {
  const result = await run([
    ...writerAddsRule,
    { toolCalls: [write("tests/free.test.ts")], usage: { output_tokens: 1000 } },
    { text: "Covered it." },
  ]);

  expect(result.turns).toMatchObject([
    { agent: "writer", outcome: "finished", text: "Added the rule. It is perfect." },
    { agent: "tester", outcome: "finished", text: "Covered it." },
  ]);
  expect(result.steps).toEqual(["writer", "writer", "tester", "tester"]);
  expect(result).toMatchObject({ succeeded: true, newTests: 1, checks: { passed: true } });
  expect(result.diff).toContain("+++ b/src/rules/free.ts");
  expect(result.diff).toContain("+++ b/tests/free.test.ts");
  expect(result.budget.spentInDollars()).toBeCloseTo(0.04, 10);
});

test("each agent can only write in its own folder", async () => {
  const bothFolders = { toolCalls: [write("src/rules/free.ts"), write("tests/free.test.ts")] };
  const { turns } = await run([bothFolders, { text: "Done." }, bothFolders, { text: "Done." }]);

  expect(turns.map((turn) => turn.steps[0]?.toolCalls.map((call) => call.failed))).toEqual([
    [false, true],
    [true, false],
  ]);
});

test("the tester starts fresh with the task and the diff, not what the writer said about it", async () => {
  const { requests } = await run([...writerAddsRule, { text: "Done." }]);
  const { messages } = requests[2]!;

  expect(messages).toHaveLength(1);
  expect(messages[0]?.content).toContain("Add a rule");
  expect(messages[0]?.content).toContain("+export const free = 1;");
  expect(JSON.stringify(messages)).not.toContain("It is perfect");
});

test("the tester sees the result of the checks it runs", async () => {
  const failing = scriptedSandbox({}, { tests: { exitCode: 1, stdout: testReport({ failed: 1 }), stderr: "expected 1 to be 2" } });
  const { turns } = await run([...writerAddsRule, { toolCalls: [{ name: "run_checks", input: {} }] }, { text: "Broken." }], failing);

  expect(turns[1]?.steps[0]?.toolCalls[0]).toMatchObject({
    failed: false,
    output: "Type check: passed\nTests: failed (0 passed, 1 failed, 0 skipped)\nexpected 1 to be 2",
  });
});

test("the checks are run again at the end, whatever the tester says", async () => {
  const failing = scriptedSandbox({}, { tests: { exitCode: 1, stdout: testReport({ failed: 1 }) } });
  const { succeeded, checks } = await run([...writerAddsRule, { text: "Everything passes!" }], failing);

  expect(succeeded).toBe(false);
  expect(checks).toMatchObject({ passed: false, tests: { counts: { failed: 1 } } });
});

test("does not succeed when no new test ran", async () => {
  const sameCount = { tests: { stdout: testReport({ passed: 2 }) } };
  const result = await run([...writerAddsRule, { text: "Tested." }], scriptedSandbox(sameCount));

  expect(result).toMatchObject({ succeeded: false, newTests: 0, checks: { passed: true } });
});

test.each([
  { reason: "doesn't finish", replies: [{ toolCalls: [write("src/a.ts")] }, { stopReason: "refusal" }], outcome: "refused" },
  { reason: "changes nothing", replies: [{ text: "Looks fine already." }], outcome: "finished" },
] as const)("the tester is not called when the writer $reason", async ({ replies, outcome }) => {
  const { turns, checks, succeeded, rounds } = await run(replies as unknown as Replies);

  expect(turns).toMatchObject([{ agent: "writer", outcome }]);
  expect({ checks, succeeded, rounds: rounds.length }).toEqual({ checks: null, succeeded: false, rounds: 1 });
});

test("spends nothing when the project fails its own checks before anyone has touched it", async () => {
  const model = scriptedModel([]);
  const broken = scriptedSandbox({ types: { exitCode: 2, stdout: "error TS1" } });

  await expect(run([], broken, model)).rejects.toThrow(/before any change[^]*error TS1/);
  expect(model.requests).toEqual([]);
});
