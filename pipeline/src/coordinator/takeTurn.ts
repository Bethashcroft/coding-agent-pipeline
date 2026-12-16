import { runAgent } from "../agents/runAgent.ts";
import type { Agent, Step, Turn } from "../agents/types.ts";
import type { Progress, Stop, TaskRun } from "./types.ts";

export async function takeTurn(run: TaskRun, progress: Progress, agent: Agent, brief: string): Promise<Turn> {
  const loop = progress.loops;
  const onStep = (step: Step) => run.onStep?.(loop, agent.name, step);
  const result = await runAgent(agent, brief, run.sendRequest, run.budget, onStep);
  const turn = { agent: agent.name, loop, ...result };
  progress.turns.push(turn);
  return turn;
}

export function whyStopped({ agent, outcome, text }: Turn): Stop | null {
  if (outcome === "finished") return null;
  if (outcome === "cost_cap") {
    return { ending: "cost_cap", reason: `The ${agent}'s next call could have gone over the cost cap.` };
  }
  const details = outcome === "api_error" ? ` (${text})` : "";
  return { ending: "agent_stopped", reason: `The ${agent} stopped early: ${outcome}${details}.` };
}
