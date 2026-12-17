import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { taskNames } from "../commands/loadTask.ts";
import { readJson } from "../readJson.ts";
import { SetupError } from "../setupError.ts";
import { validTaskName } from "../workspace/commitWork.ts";
import type { EvalTask } from "./types.ts";

const expectedShape = z.object({ hiddenTests: z.number().int().positive() });

export async function loadEvalTasks(tasksFolder: string, names: string[]): Promise<EvalTask[]> {
  const all = await taskNames(tasksFolder);
  if (all.length === 0) throw new SetupError("There are no tasks in evals/tasks.");
  const unknown = names.filter((name) => !all.includes(name));
  if (unknown.length > 0) throw new SetupError(`There is no task called ${unknown.join(", ")}.\nTasks: ${all.join(", ")}`);

  const chosen = names.length > 0 ? [...new Set(names)] : all;
  return Promise.all(chosen.map((name) => loadEvalTask(join(tasksFolder, name), name)));
}

async function loadEvalTask(folder: string, name: string): Promise<EvalTask> {
  if (!validTaskName(name)) throw new SetupError(`Task name "${name}" is not a valid branch name.`);
  const read = (file: string) => readFile(join(folder, file), "utf8").catch(() => null);
  const [task, hiddenTests, expectedFile] = await Promise.all([read("task.md"), read("hidden.test.ts"), read("expected.json")]);
  const expected = readJson(expectedFile ?? "", expectedShape);
  if (task === null || hiddenTests === null || !expected) {
    throw new SetupError(`The task ${name} needs task.md, hidden.test.ts, and expected.json with how many hidden tests must pass.`);
  }

  return { name, task, hiddenTests, expectedTests: expected.hiddenTests };
}
