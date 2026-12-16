import type { Comment } from "../agents/review.ts";
import type { SendRequest, Step, Turn } from "../agents/types.ts";
import type { Checks } from "../checks/types.ts";
import type { Sandbox } from "../sandbox/types.ts";
import type { Budget } from "./budget.ts";

export type TaskRun = {
  name: string;
  task: string;
  project: string;
  copy: string;
  sendRequest: SendRequest;
  sandbox: Sandbox;
  budget: Budget;
  mostLoops: number;
  onStep?: (loop: number, agent: string, step: Step) => void;
  onChecks?: (checks: Checks) => void;
};

export type Progress = {
  loops: number;
  turns: Turn[];
  checks: Checks | null;
  newTests: number;
  comments: Comment[];
};

export type Stop = {
  ending: "approved" | "loop_limit" | "cost_cap" | "nothing_changed" | "agent_stopped";
  reason: string;
};

export type TaskResult = Progress & Stop & { diff: string; branch: string | null };
