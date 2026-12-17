import type { EvalRunSummary, SavedEvalRun, SavedTaskRun, TaskSummary } from "../../pipeline/src/database/savedRun.ts";

type Jsonified<T> = T extends Date
  ? string
  : T extends (infer Item)[]
    ? Jsonified<Item>[]
    : T extends object
      ? { [Key in keyof T]: Jsonified<T[Key]> }
      : T;

export type EvalRunSummaryJson = Jsonified<EvalRunSummary>;
export type EvalRunJson = Jsonified<SavedEvalRun>;
export type TaskSummaryJson = Jsonified<TaskSummary>;
export type TaskRunJson = Jsonified<SavedTaskRun>;
export type TurnJson = TaskRunJson["turns"][number];
export type CallJson = TurnJson["calls"][number];
export type CheckJson = TaskRunJson["checks"][number];
