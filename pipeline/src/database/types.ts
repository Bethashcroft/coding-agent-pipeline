import type { TaskResult } from "../coordinator/types.ts";
import type { RunLog } from "../runLog/types.ts";

export type Database = {
  startTaskRun: (details: { task: string; scripted: boolean }) => Promise<TaskRecord>;
  close: () => Promise<void>;
};

export type TaskRecord = {
  id: number;
  log: RunLog;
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
