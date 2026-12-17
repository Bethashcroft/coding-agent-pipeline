import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { DiffView } from "../src/views/DiffView.tsx";
import { EvalRunView } from "../src/views/EvalRunView.tsx";
import { EvalRunsTable } from "../src/views/EvalRunsTable.tsx";
import { TaskRunView } from "../src/views/TaskRunView.tsx";
import { TaskRunsTable } from "../src/views/TaskRunsTable.tsx";
import { evalRun, evalRunSummary, taskRun, taskSummary } from "./fixtures.ts";

const textOf = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

test("lists eval runs with how many tasks passed", () => {
  const html = renderToStaticMarkup(<EvalRunsTable runs={[evalRunSummary]} />);

  expect(html).toContain('href="#/eval-runs/1"');
  expect(textOf(html)).toContain("1 of 2 passed, 3 planned");
  expect(textOf(html)).toContain("$0.0480");
  expect(textOf(html)).toContain("8,800");
  expect(textOf(html)).toContain("2m 0s");
  expect(html).toContain('dateTime="2026-12-17T13:00:00.000Z"');
});

test("marks scripted runs so their numbers aren't mistaken for Claude's", () => {
  const html = renderToStaticMarkup(<EvalRunsTable runs={[{ ...evalRunSummary, scripted: true }]} />);

  expect(textOf(html)).toContain("Scripted");
});

test("says how to make the first run when there are none", () => {
  expect(textOf(renderToStaticMarkup(<EvalRunsTable runs={[]} />))).toContain("No eval runs yet.");
  expect(textOf(renderToStaticMarkup(<TaskRunsTable runs={[]} />))).toContain("No single task runs yet.");
});

test("lists task runs outside evals", () => {
  const html = renderToStaticMarkup(<TaskRunsTable runs={[{ ...taskSummary, evalRunId: null, finishedAt: null, ending: null }]} />);

  expect(html).toContain('href="#/task-runs/7"');
  expect(textOf(html)).toContain("Not finished");
});

test("shows each task in an eval with its hidden tests", () => {
  const text = textOf(renderToStaticMarkup(<EvalRunView run={evalRun} />));

  expect(text).toContain("Eval run 1: All tasks");
  expect(text).toContain("1 of 2 tasks passed. Not run: gamma.");
  expect(text).toContain("Failed the hidden tests");
  expect(text).toContain("2 of 3");
  expect(text).toContain("14 of 14");
  expect(text).toContain("Cost cap");
  expect(text).toContain("1a121a9abcde");
});

test("says when an eval's task crashed before its hidden tests", () => {
  const crashed = { ...taskSummary, ending: "error", reason: "Docker isn't running.", hiddenTests: null };
  const text = textOf(renderToStaticMarkup(<EvalRunView run={{ ...evalRun, taskRuns: [crashed] }} />));

  expect(text).toContain("Error");
  expect(text).toContain("Not run");
});

test("shows every agent's turn, call and tool in a task run", () => {
  const html = renderToStaticMarkup(<TaskRunView run={taskRun} />);
  const text = textOf(html);

  expect(text).toContain("Task run 7: alpha");
  expect(html).toContain('href="#/eval-runs/1"');
  expect(text).toContain("Loop 1");
  expect(text).toContain("Writer");
  expect(text).toContain("Reviewer");
  expect(text).toContain("claude-opus-5-5");
  expect(text).toContain("Do alpha.");
  expect(text).toContain("write_file");
  expect(text).toContain("src/done.ts");
  expect(text).toContain("Refused");
  expect(text).toContain("That path is outside the project.");
  expect(text).toContain("+export const done = 1;");
  expect(text).toContain("agents/alpha");
});

test("shows the checks from before the agents started and from each loop", () => {
  const text = textOf(renderToStaticMarkup(<TaskRunView run={taskRun} />));

  expect(text).toContain("Before the agents");
  expect(text).toContain("Hidden tests");
  expect(text).toContain("22 passed, 1 failed");
  expect(text).toContain("expected 2 to be 3");
});

test("shows what a model wrote as text, never as markup", () => {
  const html = renderToStaticMarkup(<TaskRunView run={taskRun} />);

  expect(html).not.toContain("<script>");
  expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
});

test("links a task run outside an eval back to the list", () => {
  const html = renderToStaticMarkup(<TaskRunView run={{ ...taskRun, evalRunId: null, scripted: true }} />);

  expect(html).toContain('href="#/"');
  expect(textOf(html)).toContain("scripted replies");
});

test("shows unfinished eval runs and tasks as neutral instead of failed", () => {
  const runningEval = { ...evalRunSummary, ending: null, finishedAt: null, tasksPassed: 0 };
  const runningTask = { ...taskSummary, ending: null, finishedAt: null, passed: false, hiddenTests: null };

  expect(renderToStaticMarkup(<EvalRunsTable runs={[runningEval]} />)).toContain('class="status neutral"');
  expect(renderToStaticMarkup(<EvalRunView run={{ ...evalRun, ending: null, finishedAt: null, taskRuns: [runningTask] }} />)).toContain(
    'class="status neutral"',
  );
});

test("highlights added ++ and removed -- lines as changes, not file headers", () => {
  const diff = ["--- a/src/a.ts", "+++ b/src/a.ts", "---count;", "--- flag", "+++count;"].join("\n");
  const html = renderToStaticMarkup(<DiffView diff={diff} />);

  expect(html).toContain('<span class="file">--- a/src/a.ts\n</span>');
  expect(html).toContain('<span class="file">+++ b/src/a.ts\n</span>');
  expect(html).toContain('<span class="removed">---count;\n</span>');
  expect(html).toContain('<span class="removed">--- flag\n</span>');
  expect(html).toContain('<span class="added">+++count;\n</span>');
});
