import { join } from "node:path";
import { expect, test } from "vitest";
import { loadEvalTasks } from "../src/evals/loadEvalTasks.ts";
import { SetupError } from "../src/setupError.ts";
import { temporaryFolder } from "./temporaryFolder.ts";

const evalTask = (name: string, hiddenTests = 3) => ({
  [`${name}/task.md`]: `Do ${name}.`,
  [`${name}/hidden.test.ts`]: `hidden ${name}`,
  [`${name}/expected.json`]: JSON.stringify({ hiddenTests }),
});

test("loads every task with its hidden tests and how many must pass", async () => {
  const folder = await temporaryFolder({ ...evalTask("beta", 4), ...evalTask("alpha") });

  expect(await loadEvalTasks(folder, [])).toEqual([
    { name: "alpha", task: "Do alpha.", hiddenTests: "hidden alpha", expectedTests: 3 },
    { name: "beta", task: "Do beta.", hiddenTests: "hidden beta", expectedTests: 4 },
  ]);
});

test("loads only the tasks named, in that order, once each", async () => {
  const folder = await temporaryFolder({ ...evalTask("alpha"), ...evalTask("beta"), ...evalTask("gamma") });
  const tasks = await loadEvalTasks(folder, ["gamma", "alpha", "gamma"]);

  expect(tasks.map((task) => task.name)).toEqual(["gamma", "alpha"]);
});

test("names the tasks there are when one doesn't exist", async () => {
  const folder = await temporaryFolder({ ...evalTask("alpha"), ...evalTask("beta") });
  const loading = loadEvalTasks(folder, ["alpha", "nope"]);

  await expect(loading).rejects.toThrow(SetupError);
  await expect(loading).rejects.toThrow("There is no task called nope.\nTasks: alpha, beta");
});

test("refuses to run when there are no tasks", async () => {
  const loading = loadEvalTasks(await temporaryFolder(), []);

  await expect(loading).rejects.toThrow(SetupError);
  await expect(loading).rejects.toThrow("There are no tasks in evals/tasks.");
});

test.each([
  { file: "task.md", content: undefined },
  { file: "hidden.test.ts", content: undefined },
  { file: "expected.json", content: undefined },
  { file: "expected.json", content: '{ "hiddenTests": 0 }' },
  { file: "expected.json", content: '{ "hiddenTests": 2.5 }' },
  { file: "expected.json", content: "three" },
])("refuses a task whose $file is missing or wrong: $content", async ({ file, content }) => {
  const files: Record<string, string> = evalTask("alpha");
  if (content === undefined) delete files[`alpha/${file}`];
  else files[`alpha/${file}`] = content;
  const folder = await temporaryFolder(files);

  await expect(loadEvalTasks(join(folder), [])).rejects.toThrow(
    "The task alpha needs task.md, hidden.test.ts, and expected.json with how many hidden tests must pass.",
  );
});
