import { dataUrl, isStaticPreview } from "./dataUrl.ts";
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
    return (
      <Loaded
        url={dataUrl(`/api/eval-runs/${route.id}`)}
        heading={titleOf(route)}
        render={(run: EvalRunJson) => <EvalRunView run={run} />}
      />
    );
  }
  if (route.page === "taskRun") {
    return (
      <Loaded
        url={dataUrl(`/api/task-runs/${route.id}`)}
        heading={titleOf(route)}
        render={(run: TaskRunJson) => <TaskRunView run={run} />}
      />
    );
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
  const intro = isStaticPreview()
    ? "A live preview of the dashboard from a real scripted demo run — no server or API key needed."
    : "Every run saved in MySQL, newest first.";

  return (
    <>
      <h1>Agent runs</h1>
      <p>{intro}</p>
      <h2>Eval runs</h2>
      <Loaded url={dataUrl("/api/eval-runs")} render={(runs: EvalRunSummaryJson[]) => <EvalRunsTable runs={runs} />} />
      <h2>Single task runs</h2>
      <Loaded url={dataUrl("/api/task-runs")} render={(runs: TaskSummaryJson[]) => <TaskRunsTable runs={runs} />} />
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
