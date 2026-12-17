import { describeChecksBriefly } from "../checks/describeChecks.ts";
import { describeStep } from "../commands/describe.ts";
import type { RunLog } from "./types.ts";

export function printLog(print: (line: string) => void): RunLog {
  let shownLoop = 0;
  let agent = "";

  return {
    startTurn: async (turn) => {
      if (turn.loop !== shownLoop) print(`${shownLoop ? "\n" : ""}Loop ${turn.loop}`);
      shownLoop = turn.loop;
      agent = turn.agent;
    },
    saveStep: async (step) => print(describeStep(agent, step)),
    finishTurn: async () => {},
    saveChecks: async (loop, checks) => {
      if (loop > 0) print(describeChecksBriefly(checks));
    },
  };
}
