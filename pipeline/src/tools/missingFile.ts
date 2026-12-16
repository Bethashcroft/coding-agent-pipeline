import { ToolError } from "./tool.ts";

export function explainMissingFile(error: NodeJS.ErrnoException, path: string): never {
  if (error.code === "ENOENT") throw new ToolError(`There is no file at ${path}`);
  throw error;
}
