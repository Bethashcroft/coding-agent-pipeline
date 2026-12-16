import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { SetupError } from "../setupError.ts";

export async function loadTask(tasksFolder: string, name: string | undefined): Promise<string> {
  const entries = await readdir(tasksFolder, { withFileTypes: true });
  const names = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
  if (!name || !names.includes(name)) {
    throw new SetupError(`Choose a task: npm run task -- <name>\nTasks: ${names.join(", ")}`);
  }

  return readFile(join(tasksFolder, name, "task.md"), "utf8");
}
