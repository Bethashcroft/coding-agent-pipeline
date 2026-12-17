import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { runEval } from "../src/evals/runEval.ts";
import type { Sandbox } from "../src/sandbox/types.ts";
import { SetupError } from "../src/setupError.ts";
import { memoryDatabase } from "./memoryDatabase.ts";
import { approval, type Reply, scriptedModel } from "./scriptedModel.ts";
import { isHiddenTestRun, scriptedSandbox, testReport } from "./scriptedSandbox.ts";
import { temporaryFolder } from "./temporaryFolder.ts";

const evalTask = (name: string) => ({
  [`evals/tasks/${name}/task.md`]: `Do ${name}.`,
  [`evals/tasks/${name}/hidden.test.ts`]: `SECRET hidden tests for ${name}`,
  [`evals/tasks/${name}/expected.json`]: JSON.stringify({ hiddenTests: 3 }),
});

const write = (path: string) => ({ name: "write_file", input: { path, content: "export const done = 1;\n" } });
const oneLoop: Reply[] = [
  { toolCalls: [write("src/done.ts")] },
  { text: "Wrote it." },
  { toolCalls: [write("tests/done.test.ts")] },
  { text: "Tested it." },
  approval,
];

async function runTwoTasks(replies: Reply[], { sandbox } = scriptedSandbox(), saved = memoryDatabase(), names: string[] = []) {
  const root = await temporaryFolder({ ...evalTask("alpha"), ...evalTask("beta"), "sample-project/src/index.ts": "" });
  const model = scriptedModel(replies);
  const lines: string[] = [];
  const run = runEval({
    root,
    names,
    connect: () => model.sendRequest,
    sandbox,
    openDatabase: async () => saved.database,
    print: (line) => lines.push(line),
  });
  const passed = await run.catch((error) => error);
  return { passed, saved, root, output: lines.join("\n"), requests: model.requests };
}

describe("eval runs", { timeout: 20_000 }, () => {
  test("runs every task, scores it with its hidden tests and saves it all", async () => {
    const { passed, saved, output } = await runTwoTasks([...oneLoop, ...oneLoop]);

    expect(passed).toBe(true);
    expect(saved.evalRuns).toEqual([
      {
        label: "All tasks",
        codeVersion: "not in Git",
        scripted: false,
        settings: expect.objectContaining({ tasks: ["alpha", "beta"], mostLoops: 4, capPerTaskInDollars: 2, capPerEvalInDollars: 15 }),
        ending: "finished",
        reason: "2 of 2 tasks passed.",
      },
    ]);
    expect(saved.evalRuns[0]?.settings.agents).toEqual([
      { name: "writer", model: "claude-opus-5-5", effort: "medium", maxCalls: 20, maxTokensPerReply: 16_000 },
      { name: "tester", model: "claude-opus-5-5", effort: "medium", maxCalls: 20, maxTokensPerReply: 16_000 },
      { name: "reviewer", model: "claude-opus-5-5", effort: "medium", maxCalls: 20, maxTokensPerReply: 16_000 },
    ]);
    expect(saved.runs).toMatchObject([
      { task: "alpha", evalRunId: 1, scripted: false, result: { ending: "approved" }, hiddenTests: { loop: 1, tests: { passed: true, counts: { passed: 3 } } } },
      { task: "beta", evalRunId: 1, scripted: false, result: { ending: "approved" }, hiddenTests: { loop: 1, tests: { passed: true } } },
    ]);
    expect(output).toMatch(/Hidden tests: passed \(3 passed, 0 failed, 0 skipped\)/);
    expect(output).toMatch(/^alpha +passed +3\/3 +1 +0 +\$0\.0000 +\d+s$/m);
    expect(output).toMatch(/^beta +passed +3\/3 +1 /m);
    expect(output).toMatch(/Passed 2 of 2 tasks\. Cost \$0\.0000\. Time \d+s\.\nSaved in MySQL as eval run 1\.$/);
    expect(saved.isClosed()).toBe(true);
  });

  test("runs only the tasks it is given", async () => {
    const { saved } = await runTwoTasks(oneLoop, undefined, undefined, ["beta"]);

    expect(saved.runs.map((run) => run.task)).toEqual(["beta"]);
    expect(saved.evalRuns[0]?.label).toBe("beta");
  });

  test("a task fails when its hidden tests fail, even if the reviewer approved", async () => {
    const hiddenFails = scriptedSandbox({}, { hidden: { exitCode: 1, stdout: testReport({ passed: 2, failed: 1 }), stderr: "expected 2 to be 3" } }, {});
    const { passed, saved, output } = await runTwoTasks([...oneLoop, ...oneLoop], hiddenFails);

    expect(passed).toBe(false);
    expect(saved.runs[0]).toMatchObject({ result: { ending: "approved" }, hiddenTests: { tests: { passed: false } } });
    expect(output).toContain("Hidden tests: failed (2 passed, 1 failed, 0 skipped)\nexpected 2 to be 3");
    expect(output).toMatch(/^alpha +failed +2\/3 /m);
    expect(saved.evalRuns[0]?.reason).toBe("1 of 2 tasks passed.");
  });

  test("a task fails when fewer hidden tests pass than it expects", async () => {
    const tooFew = scriptedSandbox({}, { hidden: { stdout: testReport({ passed: 2 }) } }, {});
    const { passed, saved } = await runTwoTasks([...oneLoop, ...oneLoop], tooFew);

    expect(passed).toBe(false);
    expect(saved.runs[0]?.hiddenTests?.tests).toMatchObject({ passed: false, output: "Expected 3 hidden tests to pass. 2 did." });
  });

  test("a task fails when the agents stop without approval, even if the hidden tests pass", async () => {
    const { passed, saved, output } = await runTwoTasks([{ stopReason: "refusal" }, ...oneLoop]);

    expect(passed).toBe(false);
    expect(saved.runs[0]).toMatchObject({ result: { ending: "agent_stopped" }, hiddenTests: { tests: { passed: true } } });
    expect(output).toMatch(/^alpha +failed +3\/3 +1 /m);
  });

  test("each task stops at its own cost cap and the next task still runs", async () => {
    const dearWrite: Reply = { ...oneLoop[0], usage: { input_tokens: 475_000 } };
    const { passed, saved, requests, output } = await runTwoTasks([dearWrite, ...oneLoop]);

    expect(passed).toBe(false);
    expect(requests).toHaveLength(6);
    expect(saved.runs.map((run) => run.result?.ending)).toEqual(["cost_cap", "approved"]);
    expect(saved.evalRuns[0]).toMatchObject({ ending: "finished", reason: "1 of 2 tasks passed." });
    expect(output).toMatch(/^alpha +failed +3\/3 +1 +475,000 +\$1\.9000 /m);
  });

  test("starts no task once less than a task's cap is left of the eval's", async () => {
    const dearApproval: Reply = { ...approval, usage: { input_tokens: 3_500_000 } };
    const { passed, saved, requests, output } = await runTwoTasks([...oneLoop.slice(0, -1), dearApproval]);
    const reason = "1 of 1 tasks passed. Not run: beta. Less than $2 of the eval's $15 cap was left, and each task needs its full $2.";

    expect(passed).toBe(false);
    expect(requests).toHaveLength(5);
    expect(saved.runs.map((run) => [run.task, run.result?.ending])).toEqual([["alpha", "approved"]]);
    expect(saved.evalRuns[0]).toMatchObject({ ending: "cost_cap", reason });
    expect(output).toMatch(/Passed 1 of 1 tasks\. Cost \$14\.0000\. Time \d+s\.\nNot run: beta\. [^\n]+\nSaved in MySQL as eval run 1\.$/);
  });

  test("names the hidden test file like the must-fail test, so code can't tell them apart", async () => {
    const { sandbox } = scriptedSandbox();
    const commands: string[] = [];
    const run: Sandbox["run"] = (copy, command) => {
      commands.push(command);
      return sandbox.run(copy, command);
    };
    await runTwoTasks(oneLoop, { sandbox: { ...sandbox, run }, rounds: [] }, undefined, ["alpha"]);
    const scoring = commands.slice(-2);
    const testFiles = scoring.map((command) => command.match(/vitest run '?(tests\/[^'\s]+)'?/)?.[1]);

    expect(isHiddenTestRun(scoring[0]!)).toBe(true);
    expect(testFiles.every((file) => /^tests\/[0-9a-f-]{36}\.test\.ts$/.test(file!))).toBe(true);
  });

  test("the agents never see the hidden tests", async () => {
    const snoop: Reply = {
      toolCalls: [
        { name: "list_files", input: {} },
        { name: "read_file", input: { path: "../evals/tasks/alpha/hidden.test.ts" } },
        { name: "read_file", input: { path: "../../evals/tasks/alpha/hidden.test.ts" } },
      ],
    };
    const { requests, root } = await runTwoTasks([snoop, ...oneLoop, ...oneLoop]);
    const workEntries = await readdir(join(root, ".work"));
    const [copy] = workEntries.filter((name) => name.startsWith("alpha-"));

    expect(workEntries.filter((name) => name.endsWith("-hidden"))).toEqual([]);
    expect(JSON.stringify(requests)).not.toContain("SECRET");
    expect(await readdir(join(root, ".work", copy!, "tests"))).toEqual(["done.test.ts"]);
  });

  test("a task fails when hidden tests fail the type check", async () => {
    const badTypes = scriptedSandbox({}, { hiddenTypes: { exitCode: 2, stdout: "error TS2339: Property missing" } }, {});
    const { passed, saved } = await runTwoTasks([...oneLoop, ...oneLoop], badTypes);

    expect(passed).toBe(false);
    expect(saved.runs[0]?.hiddenTests?.tests).toMatchObject({
      passed: false,
      counts: null,
      output: expect.stringContaining("TS2339"),
    });
  });

  test("opens MySQL before checking the sandbox and closes MySQL if Docker isn't ready", async () => {
    const order: string[] = [];
    const saved = memoryDatabase();
    const sandbox = {
      ...scriptedSandbox().sandbox,
      checkReady: async () => {
        order.push("sandbox");
        throw new SetupError("Start Docker");
      },
    };
    const root = await temporaryFolder({ ...evalTask("alpha"), "sample-project/src/index.ts": "" });

    await expect(
      runEval({
        root,
        names: ["alpha"],
        connect: () => scriptedModel(oneLoop).sendRequest,
        sandbox,
        openDatabase: async () => {
          order.push("database");
          return saved.database;
        },
        print: () => {},
      }),
    ).rejects.toThrow("Start Docker");
    expect(order).toEqual(["database", "sandbox"]);
    expect(saved.isClosed()).toBe(true);
  });

  test("refuses a task that doesn't exist before spending anything", async () => {
    const { passed, requests, saved } = await runTwoTasks(oneLoop, undefined, undefined, ["nope"]);

    expect(passed).toBeInstanceOf(SetupError);
    expect(requests).toEqual([]);
    expect(saved.evalRuns).toEqual([]);
  });

  test("saves a crash on the task run and the eval run", async () => {
    const { sandbox } = scriptedSandbox();
    const run: Sandbox["run"] = (copy, command) => {
      if (isHiddenTestRun(command)) throw new Error("Docker vanished while scoring");
      return sandbox.run(copy, command);
    };
    const { passed, saved } = await runTwoTasks(oneLoop, { sandbox: { ...sandbox, run }, rounds: [] });

    expect(passed).toBeInstanceOf(Error);
    expect(saved.runs).toMatchObject([{ task: "alpha", failure: "Docker vanished while scoring" }]);
    expect(saved.evalRuns[0]).toMatchObject({ ending: "error", reason: "Docker vanished while scoring" });
    expect(saved.isClosed()).toBe(true);
  });
});
