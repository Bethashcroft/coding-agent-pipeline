import { describeComment, readReview } from "../agents/review.ts";
import { createReviewer } from "../agents/reviewer.ts";
import { createTester } from "../agents/tester.ts";
import { writeBrief } from "../agents/writeBrief.ts";
import { createWriter } from "../agents/writer.ts";
import { describeChecks } from "../checks/describeChecks.ts";
import { runChecks } from "../checks/runChecks.ts";
import { showDiff } from "../workspace/showDiff.ts";
import { findWork } from "./findWork.ts";
import { takeTurn, whyStopped } from "./takeTurn.ts";
import type { Progress, Stop, TaskRun } from "./types.ts";

export async function runLoops(run: TaskRun, testsAtStart: number): Promise<Progress & Stop> {
  const progress: Progress = { loops: 0, turns: [], checks: null, newTests: 0, comments: [] };

  while (progress.loops < run.mostLoops) {
    progress.loops += 1;
    const stoppedBeforeChecks = await writeAndTest(run, progress);
    if (stoppedBeforeChecks) return { ...progress, ...stoppedBeforeChecks, checks: null, newTests: 0 };

    const stop = await checkAndReview(run, progress, testsAtStart);
    if (stop) return { ...progress, ...stop };
  }

  return { ...progress, ending: "loop_limit", reason: `The work was not approved after ${progress.loops} loops.` };
}

async function writeAndTest(run: TaskRun, progress: Progress): Promise<Stop | null> {
  for (const agent of [createWriter(run.copy), createTester(run.copy, run.sandbox)]) {
    const comments = progress.comments.filter((comment) => comment.for === agent.name);
    if (progress.loops > 1 && comments.length === 0) continue;

    const brief = writeBrief({
      "The task": run.task,
      "The change so far": await showDiff(run.copy),
      "The check results from the last loop": progress.checks ? describeChecks(progress.checks) : "",
      "Comments to deal with": comments.map(describeComment).join("\n"),
    });
    const stop = whyStopped(await takeTurn(run, progress, agent, brief));
    if (stop) return stop;
    if ((await showDiff(run.copy)) === "") {
      return { ending: "nothing_changed", reason: "There is no change left in the copy." };
    }
  }
  return null;
}

async function checkAndReview(run: TaskRun, progress: Progress, testsAtStart: number): Promise<Stop | null> {
  const checks = await runChecks(run.copy, run.sandbox);
  run.onChecks?.(checks);
  progress.checks = checks;
  progress.newTests = (checks.tests.counts?.passed ?? 0) - testsAtStart;

  const brief = writeBrief({
    "The task": run.task,
    "The change": await showDiff(run.copy),
    "The check results": describeChecks(checks),
    "Comments from the last loop": progress.comments.map(describeComment).join("\n"),
  });
  const turn = await takeTurn(run, progress, createReviewer(run.copy), brief);
  const stop = whyStopped(turn);
  if (stop) return stop;

  const review = readReview(turn.text);
  if (!review) return { ending: "agent_stopped", reason: "The reviewer's reply could not be read." };
  progress.comments = findWork(review.comments, checks, progress.newTests);
  if (progress.comments.length > 0) return null;
  return { ending: "approved", reason: "The checks passed and the reviewer approved the work." };
}
