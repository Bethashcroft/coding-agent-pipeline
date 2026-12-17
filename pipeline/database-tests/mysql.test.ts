import type Anthropic from "@anthropic-ai/sdk";
import type { Pool, RowDataPacket } from "mysql2/promise";
import { expect, inject, onTestFinished, test } from "vitest";
import type { Step } from "../src/agents/types.ts";
import { runCommand } from "../src/commands/runCommand.ts";
import { connectMysql } from "../src/database/connectMysql.ts";
import { mysqlDatabase } from "../src/database/mysqlDatabase.ts";
import { readTaskRun } from "../src/database/readTaskRun.ts";
import { SetupError } from "../src/setupError.ts";
import { approval, type Reply, scriptedModel, sendBack } from "../tests/scriptedModel.ts";
import { scriptedSandbox } from "../tests/scriptedSandbox.ts";
import { temporaryFolder } from "../tests/temporaryFolder.ts";

const settings = inject("mysql");

const twoLoops: Reply[] = [
  { toolCalls: [{ name: "write_file", input: { path: "src/new.ts", content: "new\n" } }] },
  { text: "Wrote it.", usage: { output_tokens: 1000 } },
  { text: "Tested it." },
  sendBack({ for: "writer", file: "src/new.ts", comment: "Say more" }),
  { text: "Said more.", usage: { output_tokens: 1000 } },
  approval,
];

async function connect(): Promise<Pool> {
  const pool = await connectMysql(settings);
  onTestFinished(() => pool.end());
  return pool;
}

function step(details: Partial<Step> = {}): Step {
  const usage = { input_tokens: 0, output_tokens: 0, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 };
  return { text: "", stopReason: "end_turn", toolCalls: [], usage: usage as Anthropic.Usage, costInDollars: 0, durationMs: 5, ...details };
}

async function startedRun(pool: Pool, scripted = false) {
  const record = await mysqlDatabase(pool).startTaskRun({ task: "by-hand", scripted });
  await record.log.startTurn({ loop: 1, agent: "writer", model: "claude-opus-5-5", instructions: "Write.", handoff: { "The task": "Do it." } });
  return record;
}

test("creates the six tables once and keeps what is in them", async () => {
  const record = await startedRun(await connect());
  const pool = await connect();
  const [tables] = await pool.query<RowDataPacket[]>("SHOW TABLES");

  expect(tables.map((row) => Object.values(row)[0]).sort()).toEqual([
    "agent_turns",
    "check_runs",
    "eval_runs",
    "model_calls",
    "task_runs",
    "tool_calls",
  ]);
  expect(await readTaskRun(pool, record.id)).toMatchObject({ task: "by-hand", turns: [{ agent: "writer" }] });
});

test("a whole run can be read back step by step, with nothing about this computer in it", async () => {
  const root = await temporaryFolder({ "evals/tasks/first/task.md": "Do it.", "sample-project/src/index.ts": "" });
  const lines: string[] = [];
  const succeeded = await runCommand({
    root,
    taskName: "first",
    connect: () => scriptedModel(twoLoops).sendRequest,
    sandbox: scriptedSandbox().sandbox,
    openDatabase: async () => mysqlDatabase(await connectMysql(settings)),
    print: (line) => lines.push(line),
  });
  const id = Number(lines.at(-1)?.match(/^Saved in MySQL as task run (\d+)\.$/)?.[1]);
  const saved = await readTaskRun(await connect(), id);

  expect(succeeded).toBe(true);
  expect(saved).toMatchObject({ id, evalRunId: null, task: "first", scripted: false, ending: "approved", branch: "agents/first" });
  expect(saved?.reason).toBe("The checks passed and the reviewer approved the work.");
  expect(saved?.diff).toContain("+new");
  expect(saved?.finishedAt?.getTime()).toBeGreaterThanOrEqual(saved?.startedAt.getTime() ?? Infinity);
  expect(saved?.turns.map((turn) => `${turn.loop} ${turn.agent} ${turn.outcome} ${turn.calls.length}`)).toEqual([
    "1 writer finished 2",
    "1 tester finished 1",
    "1 reviewer finished 1",
    "2 writer finished 1",
    "2 reviewer finished 1",
  ]);

  expect(saved?.turns.map((turn) => turn.calls.map((call) => call.step))).toEqual([[1, 2], [1], [1], [1], [1]]);

  const [writer, , reviewer, writerAgain] = saved?.turns ?? [];
  expect(writer?.instructions).toMatch(/^You write the code/);
  expect(writer?.handoff).toEqual({ "The task": "Do it." });
  expect(writer?.calls[0]).toMatchObject({
    step: 1,
    stopReason: "tool_use",
    tools: [{ position: 1, tool: "write_file", input: { path: "src/new.ts", content: "new\n" }, output: "Saved src/new.ts", failed: false }],
  });
  expect(writer?.calls[1]).toMatchObject({ step: 2, reply: "Wrote it.", outputTokens: 1000, costInDollars: 0.02, tools: [] });
  expect(reviewer?.handoff["The check results"]).toContain("Tests: passed (3 passed, 0 failed, 0 skipped)");
  expect(reviewer?.calls[0]?.reply).toContain('"comment":"Say more"');
  expect(writerAgain?.handoff["Comments to deal with"]).toBe("src/new.ts: Say more");
  expect(Object.keys(writerAgain?.handoff ?? {})).toEqual([
    "The task",
    "The change so far",
    "The check results from the last loop",
    "Comments to deal with",
  ]);

  const calls = saved?.turns.flatMap((turn) => turn.calls) ?? [];
  expect(calls.reduce((sum, call) => sum + call.costInDollars, 0)).toBeCloseTo(0.04, 10);
  expect(calls.every((call) => Number.isInteger(call.durationMs) && call.durationMs >= 0)).toBe(true);
  expect(saved?.checks.map((check) => `${check.loop} ${check.kind} ${check.passed} ${check.counts?.passed ?? "-"}`)).toEqual([
    "0 types true -",
    "0 agent_tests true 2",
    "1 types true -",
    "1 agent_tests true 3",
    "2 types true -",
    "2 agent_tests true 4",
  ]);

  const everything = JSON.stringify(saved);
  expect(everything).not.toContain(root);
  expect(everything).not.toContain(root.replaceAll("\\", "/"));
});

test("saves each step as it happens, before the run is over", async () => {
  const pool = await connect();
  const record = await startedRun(pool, true);
  await record.log.saveStep(step({ text: "Reading.", stopReason: "tool_use" }));

  expect(await readTaskRun(pool, record.id)).toMatchObject({
    scripted: true,
    ending: null,
    finishedAt: null,
    turns: [{ outcome: null, finishedAt: null, calls: [{ step: 1, reply: "Reading." }] }],
  });

  await record.log.finishTurn("call_limit");
  expect((await readTaskRun(pool, record.id))?.turns[0]).toMatchObject({ outcome: "call_limit", finishedAt: expect.any(Date) });
});

test("saves why a run failed", async () => {
  const pool = await connect();
  const record = await startedRun(pool);
  await record.fail("Docker stopped.");

  expect(await readTaskRun(pool, record.id)).toMatchObject({ ending: "error", reason: "Docker stopped.", finishedAt: expect.any(Date) });
});

test("keeps text, JSON and tiny costs exactly", async () => {
  const pool = await connect();
  const record = await startedRun(pool);
  const text = "Done ✅ — naïve café 🍰";
  const input = { path: "src/ü.ts", nested: { list: [1, "two", null], flag: true } };
  const output = "x".repeat(2_000_000);
  const usage = { input_tokens: 0, output_tokens: 0, cache_creation_input_tokens: 0, cache_read_input_tokens: 1 } as Anthropic.Usage;
  await record.log.saveStep(
    step({ text, usage, costInDollars: 0.0000002, toolCalls: [{ id: "t", name: "read_file", input, output, failed: true, durationMs: 3 }] }),
  );
  await record.log.saveChecks(1, {
    passed: false,
    types: { passed: false, output: "error TS2322 ✗" },
    tests: { passed: false, counts: null, output: "" },
  });
  const saved = await readTaskRun(pool, record.id);

  expect(saved?.turns[0]?.calls[0]).toMatchObject({ reply: text, cacheReadTokens: 1, costInDollars: 0.0000002 });
  expect(saved?.turns[0]?.calls[0]?.tools).toEqual([{ position: 1, tool: "read_file", input, output, failed: true, durationMs: 3 }]);
  expect(saved?.checks).toEqual([
    { loop: 1, kind: "types", passed: false, counts: null, output: "error TS2322 ✗" },
    { loop: 1, kind: "agent_tests", passed: false, counts: null, output: "" },
  ]);
});

test("says when MySQL refuses the password", async () => {
  const connecting = connectMysql({ ...settings, password: "not-the-password" });

  await expect(connecting).rejects.toThrow(SetupError);
  await expect(connecting).rejects.toThrow(/MYSQL_PASSWORD/);
});

test("refuses tables from an older version before anything is spent", async () => {
  const pool = await connect();
  await pool.query("ALTER TABLE eval_runs DROP COLUMN reason");
  try {
    const connecting = connectMysql(settings);

    await expect(connecting).rejects.toThrow(SetupError);
    await expect(connecting).rejects.toThrow(/older version[^]*eval_runs\.reason[^]*docker compose down --volumes/);
  } finally {
    await pool.query("ALTER TABLE eval_runs ADD COLUMN reason MEDIUMTEXT NULL AFTER ending");
  }
});

test("finds nothing for a run that was never saved", async () => {
  expect(await readTaskRun(await connect(), 999_999)).toBeNull();
});
