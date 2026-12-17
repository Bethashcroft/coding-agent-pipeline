import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { SetupError } from "../setupError.ts";

type Task = { name: string; task: string };

export async function taskNames(tasksFolder: string): Promise<string[]> {
  const entries = await readdir(tasksFolder, { withFileTypes: true });
  return entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
}

export async function loadTask(tasksFolder: string, name: string | undefined): Promise<Task> {
  const names = await taskNames(tasksFolder);
  if (!name || !names.includes(name)) {
    throw new SetupError(`Choose a task: npm run task -- <name>\nTasks: ${names.join(", ")}`);
  }

  return { name, task: await readFile(join(tasksFolder, name, "task.md"), "utf8") };
}
