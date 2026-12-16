import { expect, test } from "vitest";
import { runCommand } from "../src/commands/runCommand.ts";
import type { Sandbox } from "../src/sandbox/types.ts";
import { SetupError } from "../src/setupError.ts";
import { fakeApi } from "./fakeApi.ts";
import { scriptedModel } from "./scriptedModel.ts";
import { scriptedSandbox, testReport } from "./scriptedSandbox.ts";
import { temporaryFolder } from "./temporaryFolder.ts";

async function runFirstTask(sandbox: Sandbox = scriptedSandbox().sandbox) {
  const root = await temporaryFolder({ "evals/tasks/first/task.md": "Do it.", "sample-project/src/index.ts": "" });
  const environment: NodeJS.ProcessEnv = { ANTHROPIC_API_KEY: "made-up-key" };
  const lines: string[] = [];
  const succeeded = await runCommand({
    root,
    taskName: "first",
    environment,
    sandbox,
    print: (line) => lines.push(line),
  });
  return { succeeded, environment, root, output: lines.join("\n") };
}

async function repliesFromBothAgents() {
  const request = { model: "claude-opus-5-5", max_tokens: 1, messages: [] };
  const { sendRequest } = scriptedModel([
    { toolCalls: [{ name: "write_file", input: { path: "src/new.ts", content: "new\n" } }] },
    { text: "Wrote it.", usage: { output_tokens: 1000 } },
    { text: "Tested it.", usage: { output_tokens: 1000 } },
  ]);
  return [await sendRequest(request), await sendRequest(request), await sendRequest(request)];
}

test("runs a task with the key and prints how it went", async () => {
  const received = await fakeApi(await repliesFromBothAgents());
  const { succeeded, environment, output } = await runFirstTask();

  expect(succeeded).toBe(true);
  expect(received).toEqual(Array(3).fill({ authorization: "Bearer made-up-key" }));
  expect(environment).toEqual({});
  expect(output).toMatch(
    /writer: Wrote it\.\ntester: Tested it\.[^]*\+new[^]*Tests: passed[^]*New tests: 1\nWriter: finished\nTester: finished\nCalls: 3\n[^]*Cost: \$0\.0400/,
  );
});

test("prints neither the key nor where the repo is on this computer", async () => {
  await fakeApi(await repliesFromBothAgents());
  const { output, root } = await runFirstTask();

  expect(output).toMatch(/Copy: \.work.first-\d+$/);
  expect(output).not.toContain(root);
  expect(output).not.toContain("made-up-key");
});

test("sends a lost request only once, because every copy of it could be charged for", async () => {
  const received = await fakeApi("dropped");
  const { succeeded, output } = await runFirstTask();

  expect(received).toHaveLength(1);
  expect(succeeded).toBe(false);
  expect(output).toMatch(/Writer: api_error \(.+\)/);
});

test("does not succeed when the checks fail, even if both agents finish", async () => {
  await fakeApi(await repliesFromBothAgents());
  const failing = scriptedSandbox({}, { tests: { exitCode: 1, stdout: testReport({ failed: 1 }), stderr: "expected 1 to be 2" } });
  const { succeeded, output } = await runFirstTask(failing.sandbox);

  expect(succeeded).toBe(false);
  expect(output).toContain("expected 1 to be 2");
});

test("spends nothing when the sandbox isn't ready", async () => {
  const received = await fakeApi(await repliesFromBothAgents());
  const checkReady = () => Promise.reject(new SetupError("Start Docker"));

  await expect(runFirstTask({ ...scriptedSandbox().sandbox, checkReady })).rejects.toThrow("Start Docker");
  expect(received).toEqual([]);
});
