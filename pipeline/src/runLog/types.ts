import type { Outcome, Step } from "../agents/types.ts";
import type { Checks } from "../checks/types.ts";

export type TurnStart = {
  loop: number;
  agent: string;
  model: string;
  instructions: string;
  handoff: Record<string, string>;
};

export type RunLog = {
  startTurn: (turn: TurnStart) => Promise<void>;
  saveStep: (step: Step) => Promise<void>;
  finishTurn: (outcome: Outcome) => Promise<void>;
  saveChecks: (loop: number, checks: Checks) => Promise<void>;
};
