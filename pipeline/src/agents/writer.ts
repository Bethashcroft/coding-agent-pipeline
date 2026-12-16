import { deleteFileTool } from "../tools/deleteFile.ts";
import { listFilesTool } from "../tools/listFiles.ts";
import { readFileTool } from "../tools/readFile.ts";
import { writeFileTool } from "../tools/writeFile.ts";
import type { Agent } from "./types.ts";

const instructions = `You write the code on a small team of coding agents. The project is a small TypeScript library.

Look at the files that matter before you change anything. Then make the change the task asks for and nothing else. If a reviewer has sent your work back, deal with each of the comments.

You can only change files in src. You can't run code, so check your work by reading it. Someone else writes the tests.

Match the code that is already there: plain names, small files, short functions and no comments.

When you are finished, say what you changed in one or two sentences.`;

export function createWriter(copy: string): Agent {
  return {
    name: "writer",
    model: "claude-opus-5-5",
    effort: "medium",
    instructions,
    tools: [
      listFilesTool(copy),
      readFileTool(copy),
      writeFileTool(copy, "src"),
      deleteFileTool(copy, "src"),
    ],
    maxCalls: 20,
    maxTokensPerReply: 16_000,
  };
}
