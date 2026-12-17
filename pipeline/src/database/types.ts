import type { Checks } from "../checks/types.ts";
import type { TaskResult } from "../coordinator/types.ts";
import type { RunLog } from "../runLog/types.ts";

export type Database = {
  startEvalRun: (details: EvalDetails) => Promise<EvalRecord>;
  startTaskRun: (details: { task: string; scripted: boolean; evalRunId?: number }) => Promise<TaskRecord>;
  close: () => Promise<void>;
};

export type EvalDetails = {
  label: string;
  codeVersion: string;
  settings: Record<string, unknown>;
  scripted: boolean;
};

export type EvalRecord = {
  id: number;
  finish: (ending: "finished" | "cost_cap" | "error", reason: string) => Promise<void>;
};

export type TaskRecord = {
  id: number;
  log: RunLog;
  saveHiddenTests: (loop: number, tests: Checks["tests"]) => Promise<void>;
  finish: (result: TaskResult) => Promise<void>;
  fail: (reason: string) => Promise<void>;
};

export type DatabaseSettings = {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
};
