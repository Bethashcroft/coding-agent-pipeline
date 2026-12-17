import type { Pool } from "mysql2/promise";
import { expect, inject, onTestFinished, test } from "vitest";
import { connectMysql } from "../src/database/connectMysql.ts";
import { mysqlDatabase } from "../src/database/mysqlDatabase.ts";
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
  const { passed, pool, saved } = await savedEval({ ...sandbox, run }, oneLoop);

  expect(passed).toBeInstanceOf(Error);
  expect(saved).toMatchObject({ ending: "error", reason: "Docker vanished while scoring", finishedAt: expect.any(Date) });
  expect(saved?.taskRuns).toEqual([{ id: expect.any(Number), task: "alpha", ending: "error" }]);
  expect(await readTaskRun(pool, saved?.taskRuns[0]?.id ?? 0)).toMatchObject({ ending: "error", reason: "Docker vanished while scoring" });
});

test("finds no eval run that was never saved", async () => {
  expect(await readEvalRun(await connect(), 999_999)).toBeNull();
});
