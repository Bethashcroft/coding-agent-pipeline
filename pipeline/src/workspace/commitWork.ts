import { git } from "./git.ts";

export async function commitWork(copy: string, taskName: string): Promise<string> {
  const branch = `agents/${taskName}`;
  await git(copy, "switch", "--quiet", "--create", branch);
  await git(copy, "add", "--all", "--force");
  await git(copy, "commit", "--quiet", `--message=Complete the task ${taskName}`);
  return branch;
}
