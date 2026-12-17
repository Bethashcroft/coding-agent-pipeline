import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { RunReader } from "../database/mysqlRunReader.ts";

const ownedPaths = ["eval-runs", "task-runs", "eval-runs.json", "task-runs.json"];

export async function writeStaticApi(reader: RunReader, outputFolder: string): Promise<void> {
  const evalSummaries = await reader.listEvalRuns();
  const taskSummaries = await reader.listTaskRuns();
  const evalRuns = (await Promise.all(evalSummaries.map((summary) => reader.readEvalRun(summary.id)))).filter((run) => run !== null);
  const taskIds = new Set([...taskSummaries.map((run) => run.id), ...evalRuns.flatMap((run) => run.taskRuns.map((task) => task.id))]);
  const taskRuns = (await Promise.all([...taskIds].map((id) => reader.readTaskRun(id)))).filter((run) => run !== null);

  for (const name of ownedPaths) await rm(join(outputFolder, name), { recursive: true, force: true, maxRetries: 5 });
  await mkdir(join(outputFolder, "eval-runs"), { recursive: true });
  await mkdir(join(outputFolder, "task-runs"), { recursive: true });

  await writeJson(join(outputFolder, "eval-runs.json"), evalSummaries);
  await writeJson(join(outputFolder, "task-runs.json"), taskSummaries);
  for (const run of evalRuns) await writeJson(join(outputFolder, "eval-runs", `${run.id}.json`), run);
  for (const run of taskRuns) await writeJson(join(outputFolder, "task-runs", `${run.id}.json`), run);
}

async function writeJson(path: string, data: unknown): Promise<void> {
  await writeFile(path, `${JSON.stringify(data)}\n`);
}
