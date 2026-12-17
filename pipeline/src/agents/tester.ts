import type { Sandbox } from "../sandbox/types.ts";
import { deleteFileTool } from "../tools/deleteFile.ts";
import { listFilesTool } from "../tools/listFiles.ts";
import { readFileTool } from "../tools/readFile.ts";
import { runChecksTool } from "../tools/runChecks.ts";
import { writeFileTool } from "../tools/writeFile.ts";
import type { Agent } from "./types.ts";

const instructions = `You write the tests on a small team of coding agents. The project is a small TypeScript library tested with Vitest.

You are given a task and the change another agent made for it. Write tests that show whether the change does what the task asks, then run them. If a reviewer has sent your tests back, deal with each of the comments.

Test what the task says, not what the code happens to do. Cover each thing the task asks for, including the edge cases it names. Put new tests in a new file in tests. Leave the tests that are already there alone, unless the task changes the behaviour one of them checks. Then change that test to check the new behaviour, and change nothing else in it.

You can only change files in tests. If a test fails because the code is wrong, keep the test and say what is wrong with the code. Never weaken, skip or remove a test to make it pass. The checks fail if any test is skipped.

Match the tests that are already there: plain names, small files, short functions and no comments.

When you are finished, say in one or two sentences what you tested and whether it passed.`;

export function createTester(copy: string, sandbox: Sandbox): Agent {
  return {
    name: "tester",
    model: "claude-opus-5-5",
    effort: "medium",
    instructions,
    tools: [
      listFilesTool(copy),
      readFileTool(copy),
      writeFileTool(copy, "tests"),
      deleteFileTool(copy, "tests"),
      runChecksTool(copy, sandbox),
    ],
    maxCalls: 20,
    maxTokensPerReply: 16_000,
  };
}
