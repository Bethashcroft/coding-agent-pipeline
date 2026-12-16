import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { defineTool } from "./tool.ts";

export function listFilesTool(copy: string) {
  return defineTool({
    name: "list_files",
    description: "List the path of every file in the project, one per line.",
    input: z.object({}),
    run: async () => (await filesIn(copy)).sort().join("\n"),
  });
}

async function filesIn(copy: string, folder = ""): Promise<string[]> {
  const entries = await readdir(join(copy, folder), { withFileTypes: true });
  const visible = entries.filter((entry) => !entry.name.startsWith("."));
  const files = await Promise.all(
    visible.map(async (entry) => {
      const path = `${folder}${entry.name}`;
      if (entry.isDirectory()) return filesIn(copy, `${path}/`);
      return entry.isFile() ? [path] : [];
    }),
  );
  return files.flat();
}
