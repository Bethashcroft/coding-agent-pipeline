import { homedir } from "node:os";
import { join } from "node:path";
import type { SendRequest } from "../agents/types.ts";
import { shorten } from "../checks/shorten.ts";
import type { Budget } from "../coordinator/budget.ts";
import { runTask } from "../coordinator/runTask.ts";
import type { TaskResult } from "../coordinator/types.ts";
import { hideFolder } from "../database/hideFolder.ts";
import type { Database, TaskRecord } from "../database/types.ts";
import { combineLogs } from "../runLog/combineLogs.ts";
import { printLog } from "../runLog/printLog.ts";
import type { Sandbox } from "../sandbox/types.ts";
import { mostLoops } from "../settings.ts";

type Printing = { root: string; print: (line: string) => void };

export type SavedTask = Printing & {
  taskName: string;
  task: string;
  scripted: boolean;
  evalRunId?: number;
  sendRequest: SendRequest;
  sandbox: Sandbox;
  database: Database;
  budget: Budget;
};

export async function runSavedTask(run: SavedTask): Promise<{ result: TaskResult; record: TaskRecord; copy: string }> {
  const name = `${run.scripted ? "demo-" : ""}${run.taskName}`;
  const copy = join(run.root, ".work", `${name}-${Date.now()}`);
  const record = await run.database.startTaskRun({ task: run.taskName, scripted: run.scripted, evalRunId: run.evalRunId });

  const result = await runTask({
    name,
    task: run.task,
    project: join(run.root, "sample-project"),
    copy,
    sendRequest: run.sendRequest,
    sandbox: run.sandbox,
    budget: run.budget,
    mostLoops,
    log: combineLogs(record.log, printLog(run.print)),
  }).catch((error) => saveCrash(record, error, run));

  return { result, record, copy };
}

export async function saveCrash(record: { fail: (reason: string) => Promise<void> }, error: unknown, { root, print }: Printing): Promise<never> {
  await record.fail(crashReason(error, root)).catch(() => print("This crash could not be saved in MySQL."));
  throw error;
}

export function crashReason(error: unknown, root: string): string {
  const message = error instanceof Error ? error.message : String(error);
  return shorten(hideFolder(hideFolder(message, root), homedir(), "~"));
}
