import { describeCost, describeDuration, describeEnding, describeEvalTask, describeHiddenTests, describeTokens } from "../format.ts";
import { links } from "../route.ts";
import type { EvalRunJson, TaskSummaryJson } from "../types.ts";
import { Facts } from "./Facts.tsx";
import { ScriptedNotice } from "./ScriptedBadge.tsx";
import { Status } from "./Status.tsx";
import { TableBox } from "./TableBox.tsx";
import { Time } from "./Time.tsx";

export function EvalRunView({ run }: { run: EvalRunJson }) {
  return (
    <>
      <nav aria-label="Back">
        <a href={links.home}>All runs</a>
      </nav>
      <h1>
        Eval run {run.id}: {run.label}
      </h1>
      <ScriptedNotice scripted={run.scripted} />
      <Facts
        facts={[
          ["Ending", describeEnding(run.ending)],
          ["Why", run.reason ?? "The run hasn't finished, or it stopped without saving why."],
          ["Started", <Time value={run.startedAt} />],
          ["Time", describeDuration(run.startedAt, run.finishedAt)],
          ["Code version", <code>{run.codeVersion}</code>],
        ]}
      />
      <details>
        <summary>Settings</summary>
        <pre>{JSON.stringify(run.settings, null, 2)}</pre>
      </details>
      <h2>Tasks</h2>
      {run.taskRuns.length === 0 ? <p>No task in this eval has started.</p> : <EvalTasksTable tasks={run.taskRuns} />}
    </>
  );
}

function EvalTasksTable({ tasks }: { tasks: TaskSummaryJson[] }) {
  return (
    <TableBox label="Tasks in this eval">
      <thead>
        <tr>
          <th scope="col">Task</th>
          <th scope="col">Result</th>
          <th scope="col">Hidden tests</th>
          <th scope="col">Loops</th>
          <th scope="col">Tokens</th>
          <th scope="col">Cost</th>
          <th scope="col">Time</th>
        </tr>
      </thead>
      <tbody>
        {tasks.map((task) => (
          <tr key={task.id}>
            <th scope="row">
              <a href={links.taskRun(task.id)}>{task.task}</a>
            </th>
            <td>
              <Status text={describeEvalTask(task)} good={taskStatus(task)} />
            </td>
            <td>{describeHiddenTests(task)}</td>
            <td className="number">{task.loops}</td>
            <td className="number">{describeTokens(task.tokens)}</td>
            <td className="number">{describeCost(task.costInDollars)}</td>
            <td className="number">{describeDuration(task.startedAt, task.finishedAt)}</td>
          </tr>
        ))}
      </tbody>
    </TableBox>
  );
}

function taskStatus(task: TaskSummaryJson): boolean | null {
  if (task.ending === null) return null;
  if (task.ending === "approved" && task.hiddenTests === null) return null;
  return task.passed;
}
