import type { Score } from "./types.ts";

const headings = ["Task", "Result", "Hidden tests", "Loops", "Tokens", "Cost", "Time"];

export function describeScores(scores: Score[]): string {
  const rows = [headings, ...scores.map(describeScore)];
  const widths = headings.map((_, column) => Math.max(...rows.map((row) => row[column]?.length ?? 0)));
  const last = headings.length - 1;
  return rows.map((row) => row.map((cell, column) => (column === last ? cell : cell.padEnd(widths[column]! + 2))).join("")).join("\n");
}

export function describeTotal(scores: Score[], durationMs: number): string {
  const passed = scores.filter((score) => score.passed).length;
  const cost = scores.reduce((sum, score) => sum + score.costInDollars, 0);
  return `Passed ${passed} of ${scores.length} tasks. Cost $${cost.toFixed(4)}. Time ${describeDuration(durationMs)}.`;
}

function describeScore(score: Score): string[] {
  return [
    score.task,
    score.passed ? "passed" : "failed",
    `${score.hidden.counts?.passed ?? 0}/${score.expectedTests}`,
    String(score.loops),
    score.tokens.toLocaleString("en-GB"),
    `$${score.costInDollars.toFixed(4)}`,
    describeDuration(score.durationMs),
  ];
}

function describeDuration(milliseconds: number): string {
  const seconds = Math.round(milliseconds / 1000);
  return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}
