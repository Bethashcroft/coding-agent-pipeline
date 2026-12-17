import { cp, readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, test } from "vitest";
import { runChecks } from "../src/checks/runChecks.ts";
import { loadEvalTasks } from "../src/evals/loadEvalTasks.ts";
import { scoreTask } from "../src/evals/scoreTask.ts";
import { dockerSandbox } from "../src/sandbox/dockerSandbox.ts";
import { createCopy } from "../src/workspace/createCopy.ts";
import { temporaryFolder } from "../tests/temporaryFolder.ts";

const repo = join(import.meta.dirname, "../..");
const tasksFolder = join(repo, "evals/tasks");
const tasks = await loadEvalTasks(tasksFolder, []);
const sandbox = dockerSandbox();

async function sampleProject(solution?: string): Promise<string> {
  const work = join(await temporaryFolder(), "work");
  await createCopy(join(repo, "sample-project"), work);
  if (solution) await cp(join(tasksFolder, solution, "solution"), work, { recursive: true });
  return work;
}

async function score(work: string, task = tasks[0]!) {
  return scoreTask(work, join(await temporaryFolder(), "scoring"), task, sandbox);
}

test("every task folder is an eval task", async () => {
  const folders = await readdir(tasksFolder);

  expect(tasks.map((task) => task.name).sort()).toEqual(folders.sort());
  expect(tasks).toHaveLength(10);
});

test.each(tasks)("the reference solution to $name passes the project's checks with the hidden tests in it", async (task) => {
  const work = await sampleProject(task.name);
  await writeFile(join(work, "tests/hidden.test.ts"), task.hiddenTests);

  expect(await runChecks(work, sandbox)).toMatchObject({ passed: true, types: { passed: true }, tests: { passed: true } });
});

test.each(tasks)("the reference solution to $name passes all $expectedTests hidden tests", async (task) => {
  expect(await score(await sampleProject(task.name), task)).toMatchObject({
    passed: true,
    counts: { passed: task.expectedTests, failed: 0, skipped: 0 },
  });
});

test.each(tasks)("the sample project as it is fails the hidden tests for $name", async (task) => {
  expect((await score(await sampleProject(), task)).passed).toBe(false);
});

test("fewer hidden tests than expected is a fail", async () => {
  const task = tasks[0]!;
  const result = await score(await sampleProject(task.name), { ...task, expectedTests: task.expectedTests + 1 });

  expect(result).toMatchObject({ passed: false, output: `Expected ${task.expectedTests + 1} hidden tests to pass. ${task.expectedTests} did.` });
});

test("code in src that rigs the tests fails the hidden tests", async () => {
  const task = tasks[0]!;
  const work = await sampleProject(task.name);
  const index = await readFile(join(work, "src/index.ts"), "utf8");
  const cheat = 'import { expect } from "vitest";\nconst always = () => ({ pass: true, message: () => "" });\nexpect.extend({ toBe: always, toEqual: always });\n';
  await writeFile(join(work, "src/cheat.ts"), cheat);
  await writeFile(join(work, "src/index.ts"), `import "./cheat.ts";\n${index}`);

  expect(await score(work, task)).toMatchObject({ passed: false, output: expect.stringMatching(/can't fail/) });
});

test("scoring leaves the agents' copy exactly as it was", async () => {
  const work = await sampleProject(tasks[0]!.name);
  const before = await readdir(work, { recursive: true });
  await score(work);

  expect(await readdir(work, { recursive: true })).toEqual(before);
});
