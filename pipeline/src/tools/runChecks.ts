import { z } from "zod";
import { describeChecks } from "../checks/describeChecks.ts";
import { runChecks } from "../checks/runChecks.ts";
import type { Sandbox } from "../sandbox/types.ts";
import { defineTool } from "./tool.ts";

export function runChecksTool(copy: string, sandbox: Sandbox) {
  return defineTool({
    name: "run_checks",
    description: "Type check the project and run every test in it.",
    input: z.object({}),
    run: async () => describeChecks(await runChecks(copy, sandbox)),
  });
}
