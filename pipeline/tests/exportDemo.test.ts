import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, test } from "vitest";
import type { RunReader } from "../src/database/mysqlRunReader.ts";
import { writeStaticApi } from "../src/demo/exportDemo.ts";
import { temporaryFolder } from "./temporaryFolder.ts";

const evalSummary = { id: 1, label: "Demo" };
const evalRun = { id: 1, label: "Demo", taskRuns: [{ id: 1, task: "buy-one-get-one" }] };
const singleTask = { id: 2, task: "bulk-discount" };
const taskRunsById: Record<number, { id: number; task: string }> = {
  1: { id: 1, task: "buy-one-get-one" },
  2: { id: 2, task: "bulk-discount" },
};

const reader: RunReader = {
  listEvalRuns: async () => [evalSummary] as never,
  readEvalRun: async (id) => (id === 1 ? evalRun : null) as never,
  listTaskRuns: async () => [singleTask] as never,
  readTaskRun: async (id) => (taskRunsById[id] ?? null) as never,
};

test("writes static JSON files for eval runs, single task runs and tasks inside evals", async () => {
  const output = await temporaryFolder({ "keep.txt": "safe", "eval-runs/99.json": "stale" });
  await writeStaticApi(reader, output);

  const readJson = async (file: string) => JSON.parse(await readFile(join(output, file), "utf8"));
  expect(await readFile(join(output, "keep.txt"), "utf8")).toBe("safe");
  expect(existsSync(join(output, "eval-runs/99.json"))).toBe(false);
  expect(await readJson("eval-runs.json")).toEqual([evalSummary]);
  expect(await readJson("eval-runs/1.json")).toEqual(evalRun);
  expect(await readJson("task-runs.json")).toEqual([singleTask]);
  expect(await readJson("task-runs/1.json")).toEqual(taskRunsById[1]);
  expect(await readJson("task-runs/2.json")).toEqual(taskRunsById[2]);
});
