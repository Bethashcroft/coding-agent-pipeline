import { join, relative } from "node:path";
import type { SendRequest } from "../agents/types.ts";
import { createBudget } from "../coordinator/budget.ts";
import type { Database } from "../database/types.ts";
import type { Sandbox } from "../sandbox/types.ts";
import { capPerTaskInDollars } from "../settings.ts";
import { describeResult } from "./describeResult.ts";
import { loadTask } from "./loadTask.ts";
import { runSavedTask } from "./runSavedTask.ts";

type Command = {
  root: string;
  taskName: string | undefined;
  connect: () => SendRequest;
  sandbox: Sandbox;
  openDatabase: () => Promise<Database>;
  print: (line: string) => void;
};

export async function runCommand(command: Command): Promise<boolean> {
  const { root, sandbox, print } = command;
  const { name: taskName, task } = await loadTask(join(root, "evals/tasks"), command.taskName);
  const sendRequest = command.connect();
  const database = await command.openDatabase();

  try {
    await sandbox.checkReady();
    const budget = createBudget(capPerTaskInDollars);
    const saved = await runSavedTask({ root, print, taskName, task, scripted: false, sendRequest, sandbox, database, budget });
    print(`\n${describeResult(saved.result, relative(root, saved.copy))}`);
    await saved.record.finish(saved.result);
    print(`Saved in MySQL as task run ${saved.record.id}.`);
    return saved.result.ending === "approved";
  } finally {
    await database.close().catch(() => {});
  }
}
