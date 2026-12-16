import { join } from "node:path";
import { expect, test } from "vitest";
import { createBudget } from "../src/coordinator/budget.ts";
import { runTask } from "../src/coordinator/runTask.ts";
import { git } from "../src/workspace/git.ts";
import { approval, type Reply, scriptedModel, sendBack } from "./scriptedModel.ts";
import { scriptedSandbox, testReport } from "./scriptedSandbox.ts";
import { temporaryFolder } from "./temporaryFolder.ts";

const write = (path: string, content = "export const free = 1;\n") => ({ name: "write_file", input: { path, content } });
const writerAddsRule: Reply[] = [{ toolCalls: [write("src/rules/free.ts")] }, { text: "It is perfect." }];
const testerAddsTest: Reply[] = [{ toolCalls: [write("tests/free.test.ts")] }, { text: "It all passes." }];
const firstLoop = [...writerAddsRule, ...testerAddsTest];
const forWriter = { for: "writer", file: "src/rules/free.ts", comment: "Free the cheapest unit" } as const;
const forTester = { for: "tester", file: "tests/free.test.ts", comment: "Cover an empty cart" } as const;
const failingTests = { tests: { exitCode: 1, stdout: testReport({ failed: 1 }), stderr: "expected 1 to be 2" } };

async function run(replies: Reply[], { sandbox, rounds } = scriptedSandbox(), model = scriptedModel(replies)) {
  const copy = join(await temporaryFolder(), "copy");
  const budget = createBudget(2);
  const steps: string[] = [];
  const result = await runTask({
    name: "add-a-rule",
    task: "Add a rule",
    project: join(import.meta.dirname, "../../sample-project"),
    copy,
    sendRequest: model.sendRequest,
    sandbox,
    budget,
    mostLoops: 2,
    onStep: (loop, agent) => steps.push(`${loop} ${agent}`),
  });
  const agents = result.turns.map((turn) => `${turn.loop} ${turn.agent}`);
  const briefs = model.requests.filter((request) => request.messages.length === 1).map((request) => request.messages[0]?.content);
  return { ...result, agents, briefs, requests: model.requests, rounds, copy, steps };
}

test("approved work is committed to a new branch in the copy", async () => {
  const result = await run([...firstLoop, approval]);

  expect(result).toMatchObject({ ending: "approved", loops: 1, newTests: 1, checks: { passed: true }, branch: "agents/add-a-rule" });
  expect(result.agents).toEqual(["1 writer", "1 tester", "1 reviewer"]);
  expect(result.steps).toEqual(["1 writer", "1 writer", "1 tester", "1 tester", "1 reviewer"]);
  expect(result.diff).toContain("+++ b/src/rules/free.ts");
  expect(result.diff).toContain("+++ b/tests/free.test.ts");
  expect(await git(result.copy, "log", "--format=%s", "main..agents/add-a-rule")).toBe("Complete the task add-a-rule\n");
  expect(await git(result.copy, "diff", "main", "agents/add-a-rule")).toBe(result.diff);
});

test("the writer and tester can only write in their own folders, and the reviewer can't write at all", async () => {
  const everywhere = { toolCalls: [write("src/rules/free.ts"), write("tests/free.test.ts")] };
  const { turns } = await run([everywhere, { text: "Done." }, everywhere, { text: "Done." }, everywhere, approval]);

  expect(turns.map((turn) => turn.steps[0]?.toolCalls.map((call) => call.failed))).toEqual([
    [false, true],
    [true, false],
    [true, true],
  ]);
});

test("each agent is told about the work and never what another agent said about it", async () => {
  const { briefs } = await run([...firstLoop, approval]);
  const [writer, tester, reviewer] = briefs;

  expect(writer).toContain("Add a rule");
  expect(tester).toContain("Add a rule");
  expect(tester).toContain("+++ b/src/rules/free.ts");
  expect(reviewer).toContain("Add a rule");
  expect(reviewer).toContain("+++ b/tests/free.test.ts");
  expect(reviewer).toContain("Tests: passed (3 passed, 0 failed, 0 skipped)");
  expect(briefs.join()).not.toMatch(/It is perfect|It all passes/);
});

test("only the reviewer has to reply in a set format, with comments for the writer or tester", async () => {
  const { requests } = await run([...firstLoop, approval]);
  const formats = requests.map((request) => request.output_config?.format);

  expect(formats.slice(0, 4)).toEqual(Array(4).fill(undefined));
  expect(formats[4]).toMatchObject({ type: "json_schema", schema: { required: ["summary", "comments"] } });
  expect(JSON.stringify(formats[4])).toContain('"enum":["writer","tester"]');
});

test("the tester sees the result of the checks it runs", async () => {
  const replies = [...writerAddsRule, { toolCalls: [{ name: "run_checks", input: {} }] }, { text: "Broken." }, approval];
  const secondLoop = [{ text: "Ok." }, { text: "Ok." }, approval];
  const { turns } = await run([...replies, ...secondLoop], scriptedSandbox({}, failingTests));

  expect(turns[1]?.steps[0]?.toolCalls[0]).toMatchObject({
    failed: false,
    output: "Type check: passed\nTests: failed (0 passed, 1 failed, 0 skipped)\nexpected 1 to be 2",
  });
});

test.each([
  { comments: [forWriter], secondLoop: ["2 writer", "2 reviewer"] },
  { comments: [forTester], secondLoop: ["2 tester", "2 reviewer"] },
  { comments: [forWriter, forTester], secondLoop: ["2 writer", "2 tester", "2 reviewer"] },
])("only the agents with comments work again: $secondLoop", async ({ comments, secondLoop }) => {
  const again = comments.map(() => ({ text: "Fixed." }));
  const result = await run([...firstLoop, sendBack(...comments), ...again, approval]);

  expect(result).toMatchObject({ ending: "approved", loops: 2 });
  expect(result.agents.slice(3)).toEqual(secondLoop);
});

test("an agent that works again gets its own comments, the change so far and the check results", async () => {
  const { briefs } = await run([...firstLoop, sendBack(forWriter, forTester), { text: "Ok." }, { text: "Ok." }, approval]);
  const [, , , writer, tester, reviewer] = briefs;

  expect(writer).toContain("src/rules/free.ts: Free the cheapest unit");
  expect(writer).not.toContain("Cover an empty cart");
  expect(writer).toContain("+++ b/src/rules/free.ts");
  expect(writer).toContain("Tests: passed");
  expect(tester).toContain("tests/free.test.ts: Cover an empty cart");
  expect(tester).not.toContain("Free the cheapest unit");
  expect(reviewer).toContain("Free the cheapest unit");
  expect(reviewer).toContain("Cover an empty cart");
});

test("failing checks are never approved, whatever the agents say", async () => {
  const result = await run([...firstLoop, approval, { text: "Ok." }, { text: "Ok." }, approval], scriptedSandbox({}, failingTests));

  expect(result).toMatchObject({ ending: "loop_limit", loops: 2, branch: null, checks: { passed: false } });
  expect(result.agents.slice(3)).toEqual(["2 writer", "2 tester", "2 reviewer"]);
  expect(result.briefs[3]).toContain("expected 1 to be 2");
});

test("work with no new test goes back to the tester, even if the reviewer approves", async () => {
  const sameCount = scriptedSandbox({ tests: { stdout: testReport({ passed: 2 }) } });
  const result = await run([...firstLoop, approval, { text: "Ok." }, approval], sameCount);

  expect(result).toMatchObject({ ending: "loop_limit", newTests: 0, branch: null });
  expect(result.agents.slice(3)).toEqual(["2 tester", "2 reviewer"]);
});

test("replacing old tests with new ones is not enough, and the tester is told why", async () => {
  const sameCount = scriptedSandbox({ tests: { stdout: testReport({ passed: 2 }) } });
  const { briefs } = await run([...firstLoop, approval, { text: "Ok." }, approval], sameCount);

  expect(briefs[3]).toContain("The number of passing tests did not go up. Keep the old tests and add new ones.");
});

test.each([
  { comment: { ...forTester, for: "writer" as const }, works: "2 tester" },
  { comment: { ...forWriter, for: "tester" as const }, works: "2 writer" },
])("a comment goes to the agent who can change the file: $works", async ({ comment, works }) => {
  const { agents } = await run([...firstLoop, sendBack(comment), { text: "Ok." }, approval]);

  expect(agents.slice(3)).toEqual([works, "2 reviewer"]);
});

test("never shows old check results for work that changed after them", async () => {
  const breaksIt: Reply[] = [{ toolCalls: [write("src/rules/free.ts", "broken")] }, { stopReason: "refusal" }];
  const result = await run([...firstLoop, sendBack(forWriter), ...breaksIt]);

  expect(result.diff).toContain("+broken");
  expect(result).toMatchObject({ ending: "agent_stopped", checks: null, newTests: 0 });
});

test("stops at the loop limit and says so", async () => {
  const result = await run([...firstLoop, sendBack(forWriter), { text: "Ok." }, sendBack(forWriter)]);

  expect(result).toMatchObject({ ending: "loop_limit", loops: 2, branch: null });
  expect(result.reason).toBe("The work was not approved after 2 loops.");
});

test("stops before a call that could go over the cost cap and says so", async () => {
  const result = await run([{ text: "Ok.", toolCalls: [write("src/a.ts")] }, { text: "Ok.", usage: { output_tokens: 90_000 } }]);

  expect(result).toMatchObject({ ending: "cost_cap", branch: null });
  expect(result.reason).toBe("The tester's next call could have gone over the cost cap.");
});

test.each([
  { replies: [{ stopReason: "refusal" }], ending: "agent_stopped", reason: "The writer stopped early: refused." },
  { replies: [...writerAddsRule, { stopReason: "max_tokens" }], ending: "agent_stopped", reason: "The tester stopped early: cut_off." },
  { replies: [...firstLoop, { text: "Looks good!" }], ending: "agent_stopped", reason: "The reviewer's reply could not be read." },
  { replies: [{ text: "Looks fine already." }], ending: "nothing_changed", reason: "There is no change left in the copy." },
] as { replies: Reply[]; ending: string; reason: string }[])("stops and says why: $reason", async ({ replies, ending, reason }) => {
  const result = await run(replies);

  expect(result).toMatchObject({ ending, reason, loops: 1, branch: null });
  expect(result.requests).toHaveLength(replies.length);
});

test("spends nothing when the project fails its own checks before anyone has touched it", async () => {
  const model = scriptedModel([]);
  const broken = scriptedSandbox({ types: { exitCode: 2, stdout: "error TS1" } });

  await expect(run([], broken, model)).rejects.toThrow(/before any change[^]*error TS1/);
  expect(model.requests).toEqual([]);
});
