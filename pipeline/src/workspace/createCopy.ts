import { cp, mkdir } from "node:fs/promises";
import { basename, dirname } from "node:path";
import { git } from "./git.ts";

export async function createCopy(project: string, copy: string): Promise<void> {
  await mkdir(dirname(copy), { recursive: true });
  await mkdir(copy);
  await cp(project, copy, { recursive: true, filter: (path) => path === project || isSource(basename(path)) });

  await git(copy, "init", "--quiet", "--initial-branch=main");
  await git(copy, "add", "--all", "--force");
  await git(copy, "commit", "--quiet", "--message=Starting point");
}

function isSource(name: string): boolean {
  return !name.startsWith(".") && name !== "node_modules" && name !== "dist";
}
