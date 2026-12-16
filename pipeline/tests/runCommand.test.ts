import type Anthropic from "@anthropic-ai/sdk";
import { expect, test } from "vitest";
import { connectWithKey } from "../src/commands/connect.ts";
import { runCommand } from "../src/commands/runCommand.ts";
import type { Sandbox } from "../src/sandbox/types.ts";
import { SetupError } from "../src/setupError.ts";
import { fakeApi } from "./fakeApi.ts";
import { approval, type Reply, scriptedModel, sendBack } from "./scriptedModel.ts";
import { scriptedSandbox } from "./scriptedSandbox.ts";
import { temporaryFolder } from "./temporaryFolder.ts";

async function runFirstTask(sandbox: Sandbox = scriptedSandbox().sandbox) {
  const root = await temporaryFolder({ "evals/tasks/first/task.md": "Do it.", "sample-project/src/index.ts": "" });
  const environment: NodeJS.ProcessEnv = { ANTHROPIC_API_KEY: "made-up-key" };
  const lines: string[] = [];
  const succeeded = await runCommand({
    root,
    taskName: "first",
    connect: () => connectWithKey(environment),
    sandbox,
    print: (line) => lines.push(line),
  });
  return { succeeded, environment, root, output: lines.join("\n") };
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

test("runs a task with the key and prints how it went", async () => {
  const received = await fakeApi(await messagesFrom(twoLoops));
  const { succeeded, environment, output } = await runFirstTask();

  expect(succeeded).toBe(true);
  expect(received).toEqual(Array(6).fill({ authorization: "Bearer made-up-key" }));
  expect(environment).toEqual({});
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

  expect(output).toMatch(/The work is on the branch agents\/first in \.work.first-\d+$/);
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

test("spends nothing when the sandbox isn't ready", async () => {
  const received = await fakeApi(await messagesFrom(twoLoops));
  const checkReady = () => Promise.reject(new SetupError("Start Docker"));

  await expect(runFirstTask({ ...scriptedSandbox().sandbox, checkReady })).rejects.toThrow("Start Docker");
  expect(received).toEqual([]);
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
  expect(output).toMatch(/not approved after 4 loops\.\nThe unfinished work is in \.work.first-\d+$/);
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
