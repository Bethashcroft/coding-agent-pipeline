import { unlink } from "node:fs/promises";
import { z } from "zod";
import { pathInFolder } from "./allowedPath.ts";
import { explainMissingFile } from "./missingFile.ts";
import { defineTool } from "./tool.ts";

export function deleteFileTool(copy: string, folder: string) {
  return defineTool({
    name: "delete_file",
    description: `Delete one file in the ${folder} folder.`,
    input: z.object({ path: z.string().describe(`Path from the project folder, starting with ${folder}/`) }),
    run: async ({ path }) => {
      await unlink(pathInFolder(copy, folder, path)).catch((error) => explainMissingFile(error, path));
      return `Deleted ${path}`;
    },
  });
}
