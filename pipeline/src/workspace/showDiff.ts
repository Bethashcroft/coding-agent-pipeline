import { git } from "./git.ts";

export async function showDiff(copy: string): Promise<string> {
  await git(copy, "add", "--all", "--force");
  return git(copy, "diff", "--cached", "--no-color", "--no-ext-diff");
}
