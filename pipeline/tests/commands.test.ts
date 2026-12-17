import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import type Anthropic from "@anthropic-ai/sdk";
import { expect, test } from "vitest";
import type { Step } from "../src/agents/types.ts";
import { describeStep, describeTotals } from "../src/commands/describe.ts";
import { loadTask, parseTaskName } from "../src/commands/loadTask.ts";
import { SetupError } from "../src/setupError.ts";
import { takeApiKey } from "../src/commands/takeApiKey.ts";
import { temporaryFolder } from "./temporaryFolder.ts";

const step = (changes: Partial<Step> = {}): Step => ({
  text: "",
  stopReason: "tool_use",
  toolCalls: [],
  usage: {
    input_tokens: 100,
    cache_creation_input_tokens: 400,
    cache_read_input_tokens: 1500,
    output_tokens: 250,
  } as Anthropic.Usage,
  costInDollars: 0.0123,
  durationMs: 10,
  ...changes,
});

const taskFiles = {
  "first/task.md": "Do the first thing.\n",
  "second/task.md": "Do the second thing.\n",
  "notes.txt": "",
};

test("loads a task by name", async () => {
  expect(await loadTask(await temporaryFolder(taskFiles), "first")).toEqual({
    name: "first",
    task: "Do the first thing.\n",
  });
});

test.each([undefined, "third", "../first", "notes.txt"])("lists the tasks when asked for %j", async (name) => {
  const loading = loadTask(await temporaryFolder(taskFiles), name);

  await expect(loading).rejects.toThrow(SetupError);
  await expect(loading).rejects.toThrow(/first, second$/);
});

test("throws a setup error when a task folder is missing task.md", async () => {
  const folder = await temporaryFolder(taskFiles);
  await mkdir(join(folder, "empty"));

  await expect(loadTask(folder, "empty")).rejects.toThrow(SetupError);
});

test("refuses extra command-line arguments for a single task", () => {
  expect(parseTaskName(["first"])).toBe("first");
  expect(parseTaskName([])).toBeUndefined();
  expect(() => parseTaskName(["first", "second"])).toThrow(SetupError);
});

test("takes the key out of the environment so no other program is given it", () => {
  const environment = { ANTHROPIC_API_KEY: " made-up-key ", PATH: "here" };

  expect(takeApiKey(environment)).toBe("made-up-key");
  expect(environment).toEqual({ PATH: "here" });
});

test.each([{}, { ANTHROPIC_API_KEY: "" }, { ANTHROPIC_API_KEY: "  " }])(
  "says where to put the key when the environment is %j",
  (environment) => {
    expect(() => takeApiKey(environment)).toThrow(SetupError);
    expect(() => takeApiKey(environment)).toThrow(/\.env/);
  },
);

test("describes who did what in a step, including what was refused", () => {
  const toolCalls = [
    { id: "1", name: "list_files", input: {}, output: "a", failed: false, durationMs: 1 },
    { id: "2", name: "write_file", input: { path: "src/a.ts", content: "long" }, output: "Saved", failed: false, durationMs: 1 },
    { id: "3", name: "write_file", input: { path: "tests/a.ts", content: "long" }, output: "Not there", failed: true, durationMs: 1 },
  ];

  expect(describeStep("writer", step({ text: "Adding it.", toolCalls }))).toBe(
    "writer: Adding it.\n  list_files\n  write_file src/a.ts\n  write_file tests/a.ts (refused: Not there)",
  );
});

test("adds up calls, tokens and cost", () => {
  expect(describeTotals([step(), step()])).toBe(
    "Calls: 2\nTokens: 4,000 in (3,000 from the cache), 500 out\nCost: $0.0246",
  );
});
