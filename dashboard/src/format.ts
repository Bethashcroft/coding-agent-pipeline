import type { TaskSummaryJson } from "./types.ts";

type Counts = { passed: number; failed: number; skipped: number } | null;

const endings: Record<string, string> = {
  approved: "Approved",
  loop_limit: "Loop limit",
  cost_cap: "Cost cap",
  nothing_changed: "Nothing changed",
  agent_stopped: "Agent stopped",
  error: "Error",
  finished: "Finished",
};

export function describeEnding(ending: string | null): string {
  if (ending === null) return "Not finished";
  return endings[ending] ?? ending;
}

export function describeDuration(start: string, end: string | null): string {
  if (end === null) return "Not finished";
  const seconds = Math.round((Date.parse(end) - Date.parse(start)) / 1000);
  return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}

export function describeCost(dollars: number): string {
  return `$${dollars.toFixed(4)}`;
}

export function describeTokens(tokens: number): string {
  return tokens.toLocaleString("en-GB");
}

export function describeCounts(counts: Counts): string {
  if (!counts) return "";
  const parts = [`${counts.passed} passed`];
  if (counts.failed > 0) parts.push(`${counts.failed} failed`);
  if (counts.skipped > 0) parts.push(`${counts.skipped} skipped`);
  return parts.join(", ");
}

export function describeEvalTask(task: TaskSummaryJson): string {
  if (task.passed) return "Passed";
  if (task.ending === "approved" && task.hiddenTests !== null) return "Failed the hidden tests";
  return describeEnding(task.ending);
}

export function describeHiddenTests(task: TaskSummaryJson): string {
  const counts = task.hiddenTests?.counts;
  if (!counts) return task.hiddenTests ? "Couldn't count" : "Not run";
  return `${counts.passed} of ${counts.passed + counts.failed + counts.skipped}`;
}
