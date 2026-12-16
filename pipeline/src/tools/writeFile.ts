import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { z } from "zod";
import { allowedPath } from "./allowedPath.ts";
import { defineTool, ToolError } from "./tool.ts";

export function writeFileTool(copy: string, folder: string) {
  return defineTool({
    name: "write_file",
    description: `Create a file in the ${folder} folder, or replace everything in one that is already there.`,
    input: z.object({
      path: z.string().describe(`Path from the project folder, starting with ${folder}/`),
      content: z.string().describe("Everything the file should contain"),
    }),
    run: async ({ path, content }) => {
      if (!path.startsWith(`${folder}/`)) throw new ToolError(`You can only write files in ${folder}/`);
      const fullPath = allowedPath(copy, path);
      await mkdir(dirname(fullPath), { recursive: true });
      await writeFile(fullPath, content);
      return `Saved ${path}`;
    },
  });
}
