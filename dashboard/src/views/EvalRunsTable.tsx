import { describeCost, describeDuration, describeEnding, describeTokens } from "../format.ts";
import { links } from "../route.ts";
import type { EvalRunSummaryJson } from "../types.ts";
import { ScriptedBadge } from "./ScriptedBadge.tsx";
import { Status } from "./Status.tsx";
import { TableBox } from "./TableBox.tsx";
import { Time } from "./Time.tsx";

export function EvalRunsTable({ runs }: { runs: EvalRunSummaryJson[] }) {
  if (runs.length === 0) {
    return (
      <p>
        No eval runs yet. Start one with <code>npm run eval</code>, or see a scripted one with <code>npm run demo</code>.
      </p>
    );
  }

  return (
    <TableBox label="Eval runs">
      <thead>
        <tr>
          <th scope="col">Run</th>
          <th scope="col">Started</th>
          <th scope="col">Tasks</th>
          <th scope="col">Ending</th>
          <th scope="col">Tokens</th>
          <th scope="col">Cost</th>
          <th scope="col">Time</th>
        </tr>
      </thead>
      <tbody>{runs.map((run) => <EvalRunRow key={run.id} run={run} />)}</tbody>
    </TableBox>
  );
}

function EvalRunRow({ run }: { run: EvalRunSummaryJson }) {
  const status = run.ending === null ? null : run.tasksRun > 0 && run.tasksPassed === run.plannedTasks;
  return (
    <tr>
      <th scope="row">
        <a href={links.evalRun(run.id)}>
          {run.id}: {run.label}
        </a>{" "}
        <ScriptedBadge scripted={run.scripted} />
      </th>
      <td>
        <Time value={run.startedAt} />
      </td>
      <td>
        <Status text={`${run.tasksPassed} of ${run.tasksRun} passed, ${run.plannedTasks} planned`} good={status} />
      </td>
      <td>{describeEnding(run.ending)}</td>
      <td className="number">{describeTokens(run.tokens)}</td>
      <td className="number">{describeCost(run.costInDollars)}</td>
      <td className="number">{describeDuration(run.startedAt, run.finishedAt)}</td>
    </tr>
  );
}
