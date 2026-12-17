import { Loaded } from "./Loaded.tsx";
import { links, type Route } from "./route.ts";
import type { EvalRunJson, EvalRunSummaryJson, TaskRunJson, TaskSummaryJson } from "./types.ts";
import { EvalRunView } from "./views/EvalRunView.tsx";
import { EvalRunsTable } from "./views/EvalRunsTable.tsx";
import { TaskRunView } from "./views/TaskRunView.tsx";
import { TaskRunsTable } from "./views/TaskRunsTable.tsx";

export function Page({ route }: { route: Route }) {
  if (route.page === "home") return <HomePage />;
  if (route.page === "evalRun") {
    return <Loaded url={`/api/eval-runs/${route.id}`} heading={titleOf(route)} render={(run: EvalRunJson) => <EvalRunView run={run} />} />;
  }
  if (route.page === "taskRun") {
    return <Loaded url={`/api/task-runs/${route.id}`} heading={titleOf(route)} render={(run: TaskRunJson) => <TaskRunView run={run} />} />;
  }
  return <NotFound />;
}

export function titleOf(route: Route): string {
  if (route.page === "home") return "Agent runs";
  if (route.page === "evalRun") return `Eval run ${route.id}`;
  if (route.page === "taskRun") return `Task run ${route.id}`;
  return "No such page";
}

function HomePage() {
  return (
    <>
      <h1>Agent runs</h1>
      <p>Every run saved in MySQL, newest first.</p>
      <h2>Eval runs</h2>
      <Loaded url="/api/eval-runs" render={(runs: EvalRunSummaryJson[]) => <EvalRunsTable runs={runs} />} />
      <h2>Single task runs</h2>
      <Loaded url="/api/task-runs" render={(runs: TaskSummaryJson[]) => <TaskRunsTable runs={runs} />} />
    </>
  );
}

function NotFound() {
  return (
    <>
      <h1>There is no such page</h1>
      <p>
        <a href={links.home}>See all runs</a>
      </p>
    </>
  );
}
