import { git, gitBytes } from "./git.ts";

export async function packFiles(copy: string): Promise<Buffer> {
  await git(copy, "add", "--all", "--force");
  const files = await git(copy, "write-tree");
  return gitBytes(copy, "archive", "--format=tar", files.trim());
}
