import type { Outcome, Step } from "../src/agents/types.ts";
import type { Checks } from "../src/checks/types.ts";
import type { RunLog, TurnStart } from "../src/runLog/types.ts";

export type LogEvent =
  | { event: "start"; turn: TurnStart }
  | { event: "step"; step: Step }
  | { event: "finish"; outcome: Outcome }
  | { event: "checks"; loop: number; checks: Checks };

export function memoryLog(events: LogEvent[] = []): RunLog & { events: LogEvent[] } {
  return {
    events,
    startTurn: async (turn) => {
      events.push({ event: "start", turn });
    },
    saveStep: async (step) => {
      events.push({ event: "step", step });
    },
    finishTurn: async (outcome) => {
      events.push({ event: "finish", outcome });
    },
    saveChecks: async (loop, checks) => {
      events.push({ event: "checks", loop, checks });
    },
  };
}

export function summarise(event: LogEvent): string {
  if (event.event === "start") return `start ${event.turn.loop} ${event.turn.agent}`;
  if (event.event === "step") return `step ${event.step.stopReason}`;
  if (event.event === "finish") return `finish ${event.outcome}`;
  return `checks ${event.loop} ${event.checks.passed ? "passed" : "failed"}`;
}
