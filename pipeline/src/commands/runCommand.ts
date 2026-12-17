import { homedir } from "node:os";
import { join, relative } from "node:path";
import type { SendRequest } from "../agents/types.ts";
import { describeChecks } from "../checks/describeChecks.ts";
import { shorten } from "../checks/shorten.ts";
import { createBudget } from "../coordinator/budget.ts";
import { runTask } from "../coordinator/runTask.ts";
import type { TaskResult } from "../coordinator/types.ts";
import { hideFolder } from "../database/hideFolder.ts";
import type { Database, TaskRecord } from "../database/types.ts";
import { combineLogs } from "../runLog/combineLogs.ts";
import { printLog } from "../runLog/printLog.ts";
import type { Sandbox } from "../sandbox/types.ts";
import { describeTotals } from "./describe.ts";
import { loadTask } from "./loadTask.ts";

type Command = {
  root: string;
  taskName: string | undefined;
  label?: string;
  scripted?: boolean;
  connect: () => SendRequest;
  sandbox: Sandbox;
  openDatabase: () => Promise<Database>;
  print: (line: string) => void;
};

type Run = Command & { task: string; taskFolder: string; sendRequest: SendRequest; database: Database };

const capInDollars = 2;
const mostLoops = 4;

export async function runCommand(command: Command): Promise<boolean> {
  const { name: taskFolder, task } = await loadTask(join(command.root, "evals/tasks"), command.taskName);
  const sendRequest = command.connect();
  await command.sandbox.checkReady();
  const database = await command.openDatabase();
  try {
    return await runAndSave({ ...command, task, taskFolder, sendRequest, database });
  } finally {
    await database.close();
  }
}

async function runAndSave(run: Run): Promise<boolean> {
  const { root, label = "", scripted = false, database, print } = run;
  const name = `${label}${run.taskFolder}`;
  const copy = join(root, ".work", `${name}-${Date.now()}`);
  const record = await database.startTaskRun({ task: run.taskFolder, scripted });

  const result = await runTask({
    name,
    task: run.task,
    project: join(root, "sample-project"),
    copy,
    sendRequest: run.sendRequest,
    sandbox: run.sandbox,
    budget: createBudget(capInDollars),
    mostLoops,
    log: combineLogs(record.log, printLog(print)),
  }).catch((error) => saveCrash(record, error, run));

  print(`\n${describeResult(result, relative(root, copy))}`);
  await record.finish(result);
  print(`Saved in MySQL as task run ${record.id}.`);
  return result.ending === "approved";
}

async function saveCrash(record: TaskRecord, error: unknown, { root, print }: Run): Promise<never> {
  const message = error instanceof Error ? error.message : String(error);
  const reason = shorten(hideFolder(hideFolder(message, root), homedir(), "~"));
  await record.fail(reason).catch(() => print("This crash could not be saved in MySQL."));
  throw error;
}

function describeResult({ turns, checks, newTests, diff, reason, branch }: TaskResult, copy: string): string {
  return [
    diff || "Nothing was changed.",
    checks ? `${describeChecks(checks)}\nNew tests: ${newTests}` : "This version was not checked.",
    `${describeTotals(turns.flatMap((turn) => turn.steps))}\n`,
    reason,
    branch ? `The work is on the branch ${branch} in ${copy}` : `The unfinished work is in ${copy}`,
  ].join("\n");
}
