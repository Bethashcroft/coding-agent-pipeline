import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { SetupError } from "../setupError.ts";
import { validTaskName } from "../workspace/commitWork.ts";

type Task = { name: string; task: string };

export function parseTaskName(args: string[]): string | undefined {
  if (args.length > 1) throw new SetupError("Give only one task name: npm run task -- <name>");
  return args[0];
}

export async function taskNames(tasksFolder: string): Promise<string[]> {
  const entries = await readdir(tasksFolder, { withFileTypes: true });
  return entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
}

export async function loadTask(tasksFolder: string, name: string | undefined): Promise<Task> {
  const names = await taskNames(tasksFolder);
  if (!name || !names.includes(name)) {
    throw new SetupError(`Choose a task: npm run task -- <name>\nTasks: ${names.join(", ")}`);
  }
  if (!validTaskName(name)) throw new SetupError(`Task name "${name}" is not a valid branch name.`);

  const task = await readFile(join(tasksFolder, name, "task.md"), "utf8").catch(() => null);
  if (task === null) throw new SetupError(`The task ${name} needs task.md.`);
  return { name, task };
}
