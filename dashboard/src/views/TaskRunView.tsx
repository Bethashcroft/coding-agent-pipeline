import { describeDuration, describeEnding } from "../format.ts";
import { links } from "../route.ts";
import type { TaskRunJson, TurnJson } from "../types.ts";
import { ChecksTable } from "./ChecksTable.tsx";
import { DiffView } from "./DiffView.tsx";
import { Facts } from "./Facts.tsx";
import { ScriptedNotice } from "./ScriptedBadge.tsx";
import { Time } from "./Time.tsx";
import { TurnView } from "./TurnView.tsx";

export function TaskRunView({ run }: { run: TaskRunJson }) {
  const back = run.evalRunId === null ? { href: links.home, text: "All runs" } : { href: links.evalRun(run.evalRunId), text: `Eval run ${run.evalRunId}` };
  return (
    <>
      <nav aria-label="Back">
        <a href={back.href}>{back.text}</a>
      </nav>
      <h1>
        Task run {run.id}: {run.task}
      </h1>
      <ScriptedNotice scripted={run.scripted} />
      <Facts
        facts={[
          ["Ending", describeEnding(run.ending)],
          ["Why", run.reason ?? "The run hasn't finished, or it stopped without saving why."],
          ["Started", <Time value={run.startedAt} />],
          ["Time", describeDuration(run.startedAt, run.finishedAt)],
          ["Branch", run.branch ? <code>{run.branch}</code> : "None"],
        ]}
      />
      <h2>Checks</h2>
      <ChecksTable checks={run.checks} />
      {groupByLoop(run.turns).map(([loop, turns]) => (
        <section key={loop} aria-labelledby={`loop-${loop}`}>
          <h2 id={`loop-${loop}`}>Loop {loop}</h2>
          {turns.map((turn, index) => (
            <TurnView key={index} turn={turn} />
          ))}
        </section>
      ))}
      <h2>Diff</h2>
      <DiffView diff={run.diff} />
    </>
  );
}

function groupByLoop(turns: TurnJson[]): [number, TurnJson[]][] {
  const loops = new Map<number, TurnJson[]>();
  for (const turn of turns) loops.set(turn.loop, [...(loops.get(turn.loop) ?? []), turn]);
  return [...loops];
}
