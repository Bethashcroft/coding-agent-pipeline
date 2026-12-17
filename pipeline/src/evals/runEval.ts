import { join } from "node:path";
import type { SendRequest } from "../agents/types.ts";
import { saveCrash } from "../commands/runSavedTask.ts";
import { createBudget } from "../coordinator/budget.ts";
import type { Database, EvalDetails } from "../database/types.ts";
import { millisecondsSince } from "../millisecondsSince.ts";
import type { Sandbox } from "../sandbox/types.ts";
import { capPerEvalInDollars, capPerTaskInDollars } from "../settings.ts";
import { codeVersion } from "./codeVersion.ts";
import { describeScores, describeTotal } from "./describeScores.ts";
import { evalSettings } from "./evalSettings.ts";
import { loadEvalTasks } from "./loadEvalTasks.ts";
import { runEvalTask } from "./runEvalTask.ts";
import type { EvalTask, Score } from "./types.ts";

export type Eval = {
  root: string;
  names: string[];
  label?: string;
  scripted?: boolean;
  connect: () => SendRequest;
  sandbox: Sandbox;
  openDatabase: () => Promise<Database>;
  print: (line: string) => void;
};

type EvalRun = Eval & { tasks: EvalTask[]; sendRequest: SendRequest; database: Database };

export async function runEval(options: Eval): Promise<boolean> {
  const tasks = await loadEvalTasks(join(options.root, "evals/tasks"), options.names);
  const sendRequest = options.connect();
  const database = await options.openDatabase();

  try {
    await options.sandbox.checkReady();
    return await runTasks({ ...options, tasks, sendRequest, database });
  } finally {
    await database.close().catch(() => {});
  }
}

async function runTasks(run: EvalRun): Promise<boolean> {
  const startedAt = performance.now();
  const record = await run.database.startEvalRun(await describeEval(run));
  const failed = { fail: (reason: string) => record.finish("error", reason) };
  const scores = await scoreEach(run, record.id).catch((error) => saveCrash(failed, error, run));
  const passed = scores.filter((score) => score.passed).length;
  const notRun = describeNotRun(run.tasks.slice(scores.length));

  run.print(`\n${describeScores(scores)}\n\n${describeTotal(scores, millisecondsSince(startedAt))}${notRun ? `\n${notRun}` : ""}`);
  await record.finish(notRun ? "cost_cap" : "finished", `${passed} of ${scores.length} tasks passed.${notRun ? ` ${notRun}` : ""}`);
  run.print(`Saved in MySQL as eval run ${record.id}.`);
  return passed === run.tasks.length;
}

async function scoreEach(run: EvalRun, evalRunId: number): Promise<Score[]> {
  const budget = createBudget(capPerEvalInDollars);
  const scores: Score[] = [];

  for (const [index, task] of run.tasks.entries()) {
    if (!budget.covers(capPerTaskInDollars)) break;
    run.print(`${index === 0 ? "" : "\n"}Task ${index + 1} of ${run.tasks.length}: ${task.name}\n`);
    const taskBudget = createBudget(capPerTaskInDollars, budget);
    scores.push(await runEvalTask({ ...run, task, scripted: run.scripted ?? false, evalRunId, budget: taskBudget }));
  }

  return scores;
}

function describeNotRun(tasks: EvalTask[]): string {
  if (tasks.length === 0) return "";
  const names = tasks.map((task) => task.name).join(", ");
  const caps = `Less than $${capPerTaskInDollars} of the eval's $${capPerEvalInDollars} cap was left`;
  return `Not run: ${names}. ${caps}, and each task needs its full $${capPerTaskInDollars}.`;
}

async function describeEval({ root, names, tasks, label, scripted = false, sandbox }: EvalRun): Promise<EvalDetails> {
  return {
    label: label ?? (names.length > 0 ? tasks.map((task) => task.name).join(", ") : "All tasks"),
    codeVersion: await codeVersion(root),
    settings: evalSettings(tasks, sandbox),
    scripted,
  };
}
