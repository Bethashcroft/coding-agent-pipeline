import type { Pool } from "mysql2/promise";
import { expect, inject, onTestFinished, test } from "vitest";
import { connectMysql } from "../src/database/connectMysql.ts";
import { mysqlDatabase } from "../src/database/mysqlDatabase.ts";
import { listEvalRuns } from "../src/database/listEvalRuns.ts";
import { listTaskRuns } from "../src/database/listTaskRuns.ts";
import { mysqlRunReader } from "../src/database/mysqlRunReader.ts";
import { readEvalRun } from "../src/database/readEvalRun.ts";
import { readTaskRun } from "../src/database/readTaskRun.ts";
import { runEval } from "../src/evals/runEval.ts";
import type { Sandbox } from "../src/sandbox/types.ts";
import { approval, type Reply, scriptedModel } from "../tests/scriptedModel.ts";
import { isHiddenTestRun, scriptedSandbox, testReport } from "../tests/scriptedSandbox.ts";
import { temporaryFolder } from "../tests/temporaryFolder.ts";

const settings = inject("mysql");

const evalTask = (name: string) => ({
  [`evals/tasks/${name}/task.md`]: `Do ${name}.`,
  [`evals/tasks/${name}/hidden.test.ts`]: `hidden tests for ${name}`,
  [`evals/tasks/${name}/expected.json`]: JSON.stringify({ hiddenTests: 3 }),
});

const oneLoop: Reply[] = [
  { toolCalls: [{ name: "write_file", input: { path: "src/done.ts", content: "done\n" } }] },
  { text: "Wrote it." },
  { text: "Tested it." },
  approval,
];

async function connect(): Promise<Pool> {
  const pool = await connectMysql(settings);
  onTestFinished(() => pool.end());
  return pool;
}

async function savedEval(sandbox: Sandbox, replies: Reply[]) {
  const root = await temporaryFolder({ ...evalTask("alpha"), ...evalTask("beta"), "sample-project/src/index.ts": "" });
  const lines: string[] = [];
  const passed = await runEval({
    root,
    names: [],
    connect: () => scriptedModel(replies).sendRequest,
    sandbox,
    openDatabase: async () => mysqlDatabase(await connectMysql(settings)),
    print: (line) => lines.push(line),
  }).catch((error: Error) => error);
  const pool = await connect();
  const [row] = await pool.query("SELECT MAX(id) AS id FROM eval_runs");
  const id = (row as { id: number }[])[0]!.id;
  return { passed, root, pool, id, saved: await readEvalRun(pool, id), lines };
}

test("an eval run is saved with its settings, its task runs and their hidden tests", async () => {
  const hiddenFails = scriptedSandbox({}, { hidden: { exitCode: 1, stdout: testReport({ passed: 2, failed: 1 }), stderr: "expected 2 to be 3" } }, {});
  const { passed, root, pool, id, saved, lines } = await savedEval(hiddenFails.sandbox, [...oneLoop, ...oneLoop]);

  expect(passed).toBe(false);
  expect(lines.at(-1)).toBe(`Saved in MySQL as eval run ${id}.`);
  expect(saved).toMatchObject({
    id,
    label: "All tasks",
    codeVersion: "not in Git",
    scripted: false,
    ending: "finished",
    reason: "1 of 2 tasks passed.",
    settings: { tasks: ["alpha", "beta"], mostLoops: 4, capPerTaskInDollars: 2, capPerEvalInDollars: 15 },
    taskRuns: [
      { id: expect.any(Number), task: "alpha", ending: "approved" },
      { id: expect.any(Number), task: "beta", ending: "approved" },
    ],
  });
  expect((saved?.settings as { agents: { name: string }[] }).agents.map((agent) => agent.name)).toEqual(["writer", "tester", "reviewer"]);
  expect(saved?.finishedAt?.getTime()).toBeGreaterThanOrEqual(saved?.startedAt.getTime() ?? Infinity);

  const [alpha, beta] = await Promise.all((saved?.taskRuns ?? []).map((run) => readTaskRun(pool, run.id)));
  expect(alpha?.evalRunId).toBe(id);
  expect(alpha?.checks.at(-1)).toEqual({
    loop: 1,
    kind: "hidden_tests",
    passed: false,
    counts: { passed: 2, failed: 1, skipped: 0 },
    output: "expected 2 to be 3",
  });
  expect(beta?.checks.at(-1)).toMatchObject({ loop: 1, kind: "hidden_tests", passed: true, counts: { passed: 3 } });

  const everything = JSON.stringify([saved, alpha, beta]);
  expect(everything).not.toContain(root);
  expect(everything).not.toContain(root.replaceAll("\\", "/"));
});

test("saves why an eval run stopped early", async () => {
  const { sandbox } = scriptedSandbox();
  const run: Sandbox["run"] = (copy, command) => {
    if (isHiddenTestRun(command)) throw new Error("Docker vanished while scoring");
    return sandbox.run(copy, command);
  };
  const { passed, pool, id, saved } = await savedEval({ ...sandbox, run }, oneLoop);

  expect(passed).toBeInstanceOf(Error);
  expect((await listEvalRuns(pool)).find((summary) => summary.id === id)).toMatchObject({ plannedTasks: 2, tasksRun: 1, tasksPassed: 0 });
  expect(saved).toMatchObject({ ending: "error", reason: "Docker vanished while scoring", finishedAt: expect.any(Date) });
  expect(saved?.taskRuns).toMatchObject([{ id: expect.any(Number), task: "alpha", ending: "error", passed: false }]);
  expect(await readTaskRun(pool, saved?.taskRuns[0]?.id ?? 0)).toMatchObject({ ending: "error", reason: "Docker vanished while scoring" });
});

test("finds no eval run that was never saved", async () => {
  expect(await readEvalRun(await connect(), 999_999)).toBeNull();
});

test("summarises eval runs and their tasks for the dashboard", async () => {
  const hiddenFails = scriptedSandbox({}, { hidden: { exitCode: 1, stdout: testReport({ passed: 2, failed: 1 }), stderr: "expected 2 to be 3" } }, {});
  const usage = { input_tokens: 1000, output_tokens: 100, cache_creation_input_tokens: 200, cache_read_input_tokens: 300 };
  const priced = (reply: Reply): Reply => ({ ...reply, usage });
  const { pool, id, saved, lines } = await savedEval(hiddenFails.sandbox, [...oneLoop, ...oneLoop].map(priced));
  const summary = (await listEvalRuns(pool)).find((run) => run.id === id);

  expect(lines.join("\n")).toContain("6,400");
  expect(lines.join("\n")).toContain("Cost $0.0565.");

  expect(summary).toEqual({
    id,
    label: "All tasks",
    codeVersion: "not in Git",
    scripted: false,
    ending: "finished",
    reason: "1 of 2 tasks passed.",
    startedAt: expect.any(Date),
    finishedAt: expect.any(Date),
    plannedTasks: 2,
    tasksRun: 2,
    tasksPassed: 1,
    tokens: 12_800,
    costInDollars: 0.05648,
  });
  expect(saved?.taskRuns[0]).toEqual({
    id: expect.any(Number),
    evalRunId: id,
    task: "alpha",
    scripted: false,
    ending: "approved",
    reason: "The checks passed and the reviewer approved the work.",
    passed: false,
    hiddenTests: { passed: false, counts: { passed: 2, failed: 1, skipped: 0 } },
    loops: 1,
    tokens: 6400,
    costInDollars: 0.02824,
    startedAt: expect.any(Date),
    finishedAt: expect.any(Date),
  });
  expect(saved?.taskRuns[1]).toMatchObject({ task: "beta", passed: true, hiddenTests: { passed: true } });
});

test("a task the reviewer didn't approve hasn't passed, even when its hidden tests pass", async () => {
  const unreadable: Reply[] = [...oneLoop.slice(0, 3), { text: "Looks fine to me." }];
  const { pool, id, saved } = await savedEval(scriptedSandbox().sandbox, [...unreadable, ...oneLoop]);

  expect(saved?.taskRuns).toMatchObject([
    { task: "alpha", ending: "agent_stopped", passed: false, hiddenTests: { passed: true } },
    { task: "beta", ending: "approved", passed: true, hiddenTests: { passed: true } },
  ]);
  expect((await listEvalRuns(pool)).find((summary) => summary.id === id)).toMatchObject({ tasksRun: 2, tasksPassed: 1 });
});

test("lists eval runs newest first", async () => {
  const pool = await connect();
  const ids = (await listEvalRuns(pool)).map((run) => run.id);

  expect(ids).toEqual([...ids].sort((a, b) => b - a));
});

test("lists the task runs that aren't part of an eval, newest first", async () => {
  const pool = await connect();
  const first = await mysqlDatabase(pool).startTaskRun({ task: "by-hand", scripted: true });
  const second = await mysqlDatabase(pool).startTaskRun({ task: "by-hand-again", scripted: false });
  const runs = await listTaskRuns(pool);

  expect(runs.slice(0, 2)).toMatchObject([
    { id: second.id, task: "by-hand-again", evalRunId: null, scripted: false, ending: null, hiddenTests: null, loops: 0, tokens: 0 },
    { id: first.id, task: "by-hand", evalRunId: null, scripted: true },
  ]);
  expect(runs.every((run) => run.evalRunId === null)).toBe(true);
});

test("reads everything the dashboard shows through one reader", async () => {
  const pool = await connect();
  const reader = mysqlRunReader(pool);
  const [evalRun] = await reader.listEvalRuns();
  const [taskRun] = await reader.listTaskRuns();

  expect((await reader.readEvalRun(evalRun!.id))?.id).toBe(evalRun!.id);
  expect((await reader.readTaskRun(taskRun!.id))?.id).toBe(taskRun!.id);
  expect(await reader.readEvalRun(999_999)).toBeNull();
});
