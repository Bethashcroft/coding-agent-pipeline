import { describeCost, describeDuration, describeEnding, describeTokens } from "../format.ts";
import { links } from "../route.ts";
import type { TaskSummaryJson } from "../types.ts";
import { ScriptedBadge } from "./ScriptedBadge.tsx";
import { Status } from "./Status.tsx";
import { TableBox } from "./TableBox.tsx";
import { Time } from "./Time.tsx";

export function TaskRunsTable({ runs }: { runs: TaskSummaryJson[] }) {
  if (runs.length === 0) {
    return (
      <p>
        No single task runs yet. Start one with <code>npm run task</code>.
      </p>
    );
  }

  return (
    <TableBox label="Single task runs">
      <thead>
        <tr>
          <th scope="col">Run</th>
          <th scope="col">Started</th>
          <th scope="col">Ending</th>
          <th scope="col">Loops</th>
          <th scope="col">Tokens</th>
          <th scope="col">Cost</th>
          <th scope="col">Time</th>
        </tr>
      </thead>
      <tbody>{runs.map((run) => <TaskRunRow key={run.id} run={run} />)}</tbody>
    </TableBox>
  );
}

function TaskRunRow({ run }: { run: TaskSummaryJson }) {
  return (
    <tr>
      <th scope="row">
        <a href={links.taskRun(run.id)}>
          {run.id}: {run.task}
        </a>{" "}
        <ScriptedBadge scripted={run.scripted} />
      </th>
      <td>
        <Time value={run.startedAt} />
      </td>
      <td>
        <Status text={describeEnding(run.ending)} good={run.ending === null ? null : run.ending === "approved"} />
      </td>
      <td className="number">{run.loops}</td>
      <td className="number">{describeTokens(run.tokens)}</td>
      <td className="number">{describeCost(run.costInDollars)}</td>
      <td className="number">{describeDuration(run.startedAt, run.finishedAt)}</td>
    </tr>
  );
}
