import { readFile } from "node:fs/promises";
import { z } from "zod";
import { allowedPath } from "./allowedPath.ts";
import { defineTool, ToolError } from "./tool.ts";

export function readFileTool(copy: string) {
  return defineTool({
    name: "read_file",
    description: "Read one file in the project.",
    input: z.object({ path: z.string().describe("Path from the project folder, such as src/index.ts") }),
    run: async ({ path }) => {
      const fullPath = allowedPath(copy, path);
      return readFile(fullPath, "utf8").catch((error) => {
        if (error.code === "ENOENT") throw new ToolError(`There is no file at ${path}`);
        throw error;
      });
    },
  });
}
