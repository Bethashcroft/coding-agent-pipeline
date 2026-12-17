import { SetupError } from "../setupError.ts";
import { git } from "./git.ts";

const safeName = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

export function validTaskName(taskName: string): boolean {
  return safeName.test(taskName) && !taskName.includes("..") && !taskName.endsWith(".") && !taskName.endsWith(".lock");
}

export async function commitWork(copy: string, taskName: string): Promise<string> {
  if (!validTaskName(taskName)) throw new SetupError(`Task name "${taskName}" is not a valid branch name.`);

  const branch = `agents/${taskName}`;
  await git(copy, "switch", "--quiet", "--create", branch);
  await git(copy, "add", "--all", "--force");
  await git(copy, "commit", "--quiet", `--message=Complete the task ${taskName}`);
  return branch;
}
