import { cp, mkdir } from "node:fs/promises";
import { basename, dirname, resolve } from "node:path";
import { git } from "./git.ts";

export async function createCopy(project: string, copy: string): Promise<void> {
  const root = resolve(project);
  await mkdir(dirname(copy), { recursive: true });
  await mkdir(copy);
  await cp(root, copy, { recursive: true, filter: (path) => path === root || isSource(path, root) });

  await git(copy, "init", "--quiet", "--initial-branch=main");
  await git(copy, "add", "--all", "--force");
  await git(copy, "commit", "--quiet", "--message=Starting point");
}

function isSource(path: string, root: string): boolean {
  const name = basename(path);
  if (name.startsWith(".")) return false;
  if (dirname(path) === root && (name === "node_modules" || name === "dist")) return false;
  return true;
}
