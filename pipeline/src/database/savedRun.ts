import type { TestCounts } from "../checks/types.ts";

export type SavedTool = {
  position: number;
  tool: string;
  input: unknown;
  output: string;
  failed: boolean;
  durationMs: number;
};

export type SavedCall = {
  step: number;
  reply: string;
  stopReason: string | null;
  inputTokens: number;
  cacheWriteTokens: number;
  cacheReadTokens: number;
  outputTokens: number;
  costInDollars: number;
  durationMs: number;
  tools: SavedTool[];
};

export type SavedTurn = {
  loop: number;
  agent: string;
  model: string;
  instructions: string;
  handoff: Record<string, string>;
  outcome: string | null;
  startedAt: Date;
  finishedAt: Date | null;
  calls: SavedCall[];
};

export type SavedCheck = {
  loop: number;
  kind: "types" | "agent_tests" | "hidden_tests";
  passed: boolean;
  counts: TestCounts | null;
  output: string;
};

export type SavedTaskRun = {
  id: number;
  evalRunId: number | null;
  task: string;
  scripted: boolean;
  ending: string | null;
  reason: string | null;
  branch: string | null;
  diff: string | null;
  startedAt: Date;
  finishedAt: Date | null;
  turns: SavedTurn[];
  checks: SavedCheck[];
};

export type TaskSummary = {
  id: number;
  evalRunId: number | null;
  task: string;
  scripted: boolean;
  ending: string | null;
  reason: string | null;
  passed: boolean;
  hiddenTests: { passed: boolean; counts: TestCounts | null } | null;
  loops: number;
  tokens: number;
  costInDollars: number;
  startedAt: Date;
  finishedAt: Date | null;
};

export type SavedEvalRun = {
  id: number;
  label: string;
  codeVersion: string;
  settings: Record<string, unknown>;
  scripted: boolean;
  ending: string | null;
  reason: string | null;
  startedAt: Date;
  finishedAt: Date | null;
  taskRuns: TaskSummary[];
};

export type EvalRunSummary = Omit<SavedEvalRun, "settings" | "taskRuns"> & {
  plannedTasks: number;
  tasksRun: number;
  tasksPassed: number;
  tokens: number;
  costInDollars: number;
};
