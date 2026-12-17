import { runAgent } from "../agents/runAgent.ts";
import type { Agent, AgentResult, Turn } from "../agents/types.ts";
import { writeBrief } from "../agents/writeBrief.ts";
import type { Progress, Stop, TaskRun } from "./types.ts";

export async function takeTurn(run: TaskRun, progress: Progress, agent: Agent, sections: Record<string, string>): Promise<Turn> {
  const loop = progress.loops;
  const handoff = Object.fromEntries(Object.entries(sections).filter(([, text]) => text !== ""));
  await run.log.startTurn({ loop, agent: agent.name, model: agent.model, instructions: agent.instructions, handoff });

  const result = await runLoggedAgent(run, agent, writeBrief(handoff));
  await run.log.finishTurn(result.outcome);

  const turn = { agent: agent.name, loop, ...result };
  progress.turns.push(turn);
  return turn;
}

async function runLoggedAgent(run: TaskRun, agent: Agent, brief: string): Promise<AgentResult> {
  try {
    return await runAgent(agent, brief, run.sendRequest, run.budget, run.log.saveStep);
  } catch (error) {
    await run.log.finishTurn("error").catch(() => {});
    throw error;
  }
}

export function whyStopped({ agent, outcome, text }: Turn): Stop | null {
  if (outcome === "finished") return null;
  if (outcome === "cost_cap") {
    return { ending: "cost_cap", reason: `The ${agent}'s next call could have gone over the cost cap.` };
  }
  const details = outcome === "api_error" ? ` (${text})` : "";
  return { ending: "agent_stopped", reason: `The ${agent} stopped early: ${outcome}${details}.` };
}
