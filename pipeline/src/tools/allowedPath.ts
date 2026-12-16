import { lstatSync } from "node:fs";
import { join } from "node:path";
import { ToolError } from "./tool.ts";

const plainName = /^[A-Za-z0-9_-]([A-Za-z0-9_.-]*[A-Za-z0-9_-])?$/;
const windowsDevice = /^(aux|con|nul|prn|com\d|lpt\d)(\.|$)/i;
const longestPath = 150;

export function allowedPath(copy: string, path: string): string {
  const names = path.split("/");
  if (path.length > longestPath || !names.every(isPlainName)) {
    throw new ToolError("Use a short path inside the project with plain names, such as src/index.ts");
  }

  for (let depth = 1; depth < names.length; depth += 1) {
    checkKind(copy, names.slice(0, depth).join("/"), "folder");
  }
  checkKind(copy, path, "file");

  return join(copy, path);
}

export function pathInFolder(copy: string, folder: string, path: string): string {
  if (!path.startsWith(`${folder}/`)) throw new ToolError(`You can only change files in ${folder}/`);
  return allowedPath(copy, path);
}

function isPlainName(name: string): boolean {
  return plainName.test(name) && !windowsDevice.test(name);
}

function checkKind(copy: string, path: string, expected: "file" | "folder") {
  const found = lstatSync(join(copy, path), { throwIfNoEntry: false });
  const matches = expected === "file" ? found?.isFile() : found?.isDirectory();
  if (found && !matches) throw new ToolError(`${path} is not a ${expected}`);
}
