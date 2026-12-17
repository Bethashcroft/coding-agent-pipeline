import type { Checks } from "../checks/types.ts";

export type EvalTask = {
  name: string;
  task: string;
  hiddenTests: string;
  expectedTests: number;
};

export type Score = {
  task: string;
  passed: boolean;
  hidden: Checks["tests"];
  expectedTests: number;
  loops: number;
  tokens: number;
  costInDollars: number;
  durationMs: number;
};
