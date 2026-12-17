import { homedir } from "node:os";
import { join } from "node:path";
import type Anthropic from "@anthropic-ai/sdk";
import { describe, expect, test } from "vitest";
import { connectWithKey } from "../src/commands/connect.ts";
import { runCommand } from "../src/commands/runCommand.ts";
import type { Database } from "../src/database/types.ts";
import type { Sandbox } from "../src/sandbox/types.ts";
import { SetupError } from "../src/setupError.ts";
import { fakeApi } from "./fakeApi.ts";
import { memoryDatabase } from "./memoryDatabase.ts";
import { approval, type Reply, scriptedModel, sendBack } from "./scriptedModel.ts";
import { scriptedSandbox } from "./scriptedSandbox.ts";
import { temporaryFolder } from "./temporaryFolder.ts";

async function runFirstTask(
  sandbox: Sandbox = scriptedSandbox().sandbox,
  saved = memoryDatabase(),
  openDatabase: () => Promise<Database> = async () => saved.database,
  lines: string[] = [],
) {
  const root = await temporaryFolder({ "evals/tasks/first/task.md": "Do it.", "sample-project/src/index.ts": "" });
  const environment: NodeJS.ProcessEnv = { ANTHROPIC_API_KEY: "made-up-key" };
  const succeeded = await runCommand({
    root,
    taskName: "first",
    connect: () => connectWithKey(environment),
    sandbox,
    openDatabase,
    print: (line) => lines.push(line),
  });
  return { succeeded, environment, root, output: lines.join("\n"), saved };
}

const writerStarts: Reply[] = [
  { toolCalls: [{ name: "write_file", input: { path: "src/new.ts", content: "new\n" } }] },
  { text: "Wrote it.", usage: { output_tokens: 1000 } },
];
const sentBack = sendBack({ for: "writer", file: "src/new.ts", comment: "Say more" });
const twoLoops: Reply[] = [
  ...writerStarts,
  { text: "Tested it." },
  sentBack,
  { text: "Said more.", usage: { output_tokens: 1000 } },
  approval,
];

async function messagesFrom(replies: Reply[]): Promise<Anthropic.Message[]> {
  const { sendRequest } = scriptedModel(replies);
  const messages: Anthropic.Message[] = [];
  while (messages.length < replies.length) {
    messages.push(await sendRequest({ model: "claude-opus-5-5", max_tokens: 1, messages: [] }));
  }
  return messages;
}

function crashingSandbox(message: (copy: string) => string): Sandbox {
  const { sandbox } = scriptedSandbox();
  let typeChecks = 0;
  const run: Sandbox["run"] = (copy, command) => {
    if (command.includes("tsc") && ++typeChecks === 2) throw new Error(message(copy));
    return sandbox.run(copy, command);
  };
  return { ...sandbox, run };
}

function failingDatabase(saved: ReturnType<typeof memoryDatabase>, failing: "finish" | "fail"): Database {
  return {
    ...saved.database,
    startTaskRun: async (details) => ({
      ...(await saved.database.startTaskRun(details)),
      [failing]: () => Promise.reject(new Error("MySQL restarted")),
    }),
  };
}

describe("task command", { timeout: 20_000 }, () => {
  test("runs a task with the key and prints how it went", async () => {
    const received = await fakeApi(await messagesFrom(twoLoops));
    const { succeeded, environment, output } = await runFirstTask();

    expect(succeeded).toBe(true);
    expect(received).toEqual(Array(6).fill({ authorization: "Bearer made-up-key" }));
    expect(environment).toEqual({});
    expect(output).toMatch(/^Loop 1\n/);
    expect(output).toContain(`Loop 1
writer:
  write_file src/new.ts
writer: Wrote it.
tester: Tested it.
checks: types passed, tests passed (3 passed, 0 failed, 0 skipped)
reviewer: Sent back. Not yet.
  writer, src/new.ts: Say more

Loop 2
writer: Said more.
checks: types passed, tests passed (4 passed, 0 failed, 0 skipped)
reviewer: Approved. Good.
`);
    expect(output).toMatch(/\+new[^]*Tests: passed[^]*New tests: 2\nCalls: 6\n[^]*Cost: \$0\.0400\n\nThe checks passed/);
  });

  test("prints neither the key nor where the repo is on this computer", async () => {
    await fakeApi(await messagesFrom(twoLoops));
    const { output, root } = await runFirstTask();

    expect(output).toMatch(/The work is on the branch agents\/first in \.work.first-\d+\nSaved in MySQL as task run 1\.$/);
    expect(output).not.toContain(root);
    expect(output).not.toContain("made-up-key");
  });

  test("sends a lost request only once, because every copy of it could be charged for", async () => {
    const received = await fakeApi("dropped");
    const { succeeded, output } = await runFirstTask();

    expect(received).toHaveLength(1);
    expect(succeeded).toBe(false);
    expect(output).toMatch(/The writer stopped early: api_error \(.+\)\./);
  });

  test("saves the run in the database and says where", async () => {
    await fakeApi(await messagesFrom(twoLoops));
    const { output, saved } = await runFirstTask();
    const [run] = saved.runs;

    expect(saved.runs).toHaveLength(1);
    expect(run).toMatchObject({ task: "first", scripted: false, result: { ending: "approved", branch: "agents/first" } });
    expect(run?.events.filter((event) => event.event === "step")).toHaveLength(6);
    expect(output).toMatch(/The work is on the branch agents\/first in \.work.first-\d+\nSaved in MySQL as task run 1\.$/);
    expect(saved.isClosed()).toBe(true);
  });

  test("spends nothing when MySQL isn't ready", async () => {
    const received = await fakeApi(await messagesFrom(twoLoops));
    const openDatabase = () => Promise.reject(new SetupError("Start MySQL"));

    await expect(runFirstTask(undefined, undefined, openDatabase)).rejects.toThrow("Start MySQL");
    expect(received).toEqual([]);
  });

  test("saves a run that crashes, with why but not where the repo or home folder is", async () => {
    await fakeApi(await messagesFrom(twoLoops));
    const config = join(homedir(), ".docker", "config.json");
    const saved = memoryDatabase();

    await expect(runFirstTask(crashingSandbox((copy) => `Docker vanished checking ${copy} with ${config}`), saved)).rejects.toThrow("Docker vanished");
    const [crashed] = saved.runs;
    expect(crashed?.failure).toMatch(/^Docker vanished checking \.[\\/]\.work[\\/]first-\d+ with ~[\\/]\.docker[\\/]config\.json$/);
    expect(crashed?.events.filter((event) => event.event === "step")).toHaveLength(3);
    expect(saved.isClosed()).toBe(true);
  });

  test("keeps a saved crash reason short", async () => {
    await fakeApi(await messagesFrom(twoLoops));
    const saved = memoryDatabase();

    await expect(runFirstTask(crashingSandbox(() => "x".repeat(100_000)), saved)).rejects.toThrow();
    expect(saved.runs[0]?.failure?.length).toBeLessThan(9000);
  });

  test("says so when a crash can't be saved, and still reports the crash", async () => {
    await fakeApi(await messagesFrom(twoLoops));
    const saved = memoryDatabase();
    const lines: string[] = [];
    const database = failingDatabase(saved, "fail");

    await expect(runFirstTask(crashingSandbox(() => "Docker vanished"), saved, async () => database, lines)).rejects.toThrow("Docker vanished");
    expect(lines.at(-1)).toBe("This crash could not be saved in MySQL.");
  });

  test("still shows how a paid run went when saving its result fails", async () => {
    await fakeApi(await messagesFrom(twoLoops));
    const saved = memoryDatabase();
    const lines: string[] = [];
    const database = failingDatabase(saved, "finish");

    await expect(runFirstTask(undefined, saved, async () => database, lines)).rejects.toThrow("MySQL restarted");
    expect(lines.join("\n")).toMatch(/\+new[^]*Cost: \$0\.0400\n\nThe checks passed[^]*branch agents\/first/);
  });

  test("spends nothing and closes MySQL when the sandbox isn't ready", async () => {
    const received = await fakeApi(await messagesFrom(twoLoops));
    const order: string[] = [];
    const saved = memoryDatabase();
    const checkReady = async () => {
      order.push("sandbox");
      throw new SetupError("Start Docker");
    };
    const openDatabase = async () => {
      order.push("database");
      return saved.database;
    };

    await expect(runFirstTask({ ...scriptedSandbox().sandbox, checkReady }, saved, openDatabase)).rejects.toThrow("Start Docker");
    expect(received).toEqual([]);
    expect(order).toEqual(["database", "sandbox"]);
    expect(saved.isClosed()).toBe(true);
  });

  test("waits and sends again when Claude is busy", async () => {
    const received = await fakeApi(await messagesFrom(twoLoops), { busyTimes: 2 });

    expect((await runFirstTask()).succeeded).toBe(true);
    expect(received).toHaveLength(8);
  });

  test("stops after 4 loops", async () => {
    const oneMoreLoop = [{ text: "Said more." }, sentBack];
    const replies = [...writerStarts, { text: "Tested it." }, sentBack, ...Array(6).fill(oneMoreLoop).flat()];
    const received = await fakeApi(await messagesFrom(replies));
    const { succeeded, output } = await runFirstTask();

    expect(succeeded).toBe(false);
    expect(received).toHaveLength(10);
    expect(output).toMatch(/not approved after 4 loops\.\nThe unfinished work is in \.work.first-\d+\nSaved in MySQL/);
  });

  test("stops before spending more than $2", async () => {
    const received = await fakeApi(await messagesFrom([{ ...writerStarts[0]! }, { text: "Wrote it.", usage: { output_tokens: 85_000 } }]));
    const { succeeded, output } = await runFirstTask();

    expect(succeeded).toBe(false);
    expect(received).toHaveLength(2);
    expect(output).toContain("Cost: $1.7000");
    expect(output).toContain("The tester's next call could have gone over the cost cap.");
    expect(output).toContain("This version was not checked.");
  });
});
