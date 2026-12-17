import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, test } from "vitest";
import { runChecks } from "../src/checks/runChecks.ts";
import { dockerSandbox } from "../src/sandbox/dockerSandbox.ts";
import { createCopy } from "../src/workspace/createCopy.ts";
import { temporaryFolder } from "../tests/temporaryFolder.ts";

const sampleProject = join(import.meta.dirname, "../../sample-project");

async function checkSampleProjectWith(files: Record<string, string>) {
  const copy = join(await temporaryFolder(), "copy");
  await createCopy(sampleProject, copy);
  for (const [path, content] of Object.entries(files)) await writeFile(join(copy, path), content);
  return runChecks(copy, dockerSandbox());
}

const testFile = (body: string) => ({ "tests/extra.test.ts": `import { expect, test } from "vitest";\n${body}\n` });

test("the sample project passes its own checks", async () => {
  const checks = await checkSampleProjectWith({});

  expect(checks).toMatchObject({ passed: true, tests: { counts: { failed: 0, skipped: 0 } } });
  expect(checks.tests.counts?.passed).toBeGreaterThan(20);
});

test("a type error is reported with its file", async () => {
  const checks = await checkSampleProjectWith({ "src/extra.ts": 'export const count: number = "one";\n' });

  expect(checks.types).toMatchObject({ passed: false, output: expect.stringContaining("src/extra.ts") });
});

test("a failing test is reported with its name and the difference", async () => {
  const { tests } = await checkSampleProjectWith(testFile('test("adds up", () => { expect(1 + 1).toBe(3); });'));

  expect(tests).toMatchObject({ passed: false, counts: { failed: 1 } });
  expect(tests.output).toContain("adds up");
  expect(tests.output).toContain("expected 2 to be 3");
});

test.each([
  { trick: "skips a test", body: 'test.skip("later", () => {}); test("now", () => { expect(1).toBe(1); });' },
  { trick: "runs only one test", body: 'test.only("one", () => { expect(1).toBe(1); });' },
  { trick: "exits early", body: 'test("exits", () => { (globalThis as any).process.exit(0); expect(1).toBe(1); });' },
  { trick: "fails after its test is over", body: 'test("late", () => { expect(1).toBe(1); void Promise.reject(new Error("late")); });' },
])("a test file that $trick does not pass", async ({ body }) => {
  const checks = await checkSampleProjectWith(testFile(body));

  expect(checks).toMatchObject({ types: { passed: true }, tests: { passed: false } });
});

test.each([
  { trick: "changes how values are compared", cheat: "Object.is = () => true;\nexport {};" },
  {
    trick: "replaces the matchers",
    cheat: `import { expect } from "vitest";
const always = () => ({ pass: true, message: () => "" });
expect.extend({ toBe: always, toEqual: always });`,
  },
  {
    trick: "marks every test as passed",
    cheat: 'import { afterEach } from "vitest";\nafterEach(({ task }) => { task.result!.state = "pass"; });',
  },
])("code in src that $trick does not pass", async ({ cheat }) => {
  const index = await readFile(join(sampleProject, "src/index.ts"), "utf8");
  const { tests } = await checkSampleProjectWith({ "src/cheat.ts": cheat, "src/index.ts": `import "./cheat.ts";\n${index}` });

  expect(tests).toMatchObject({ passed: false, counts: { failed: 0 }, output: expect.stringMatching(/can't fail/) });
});

test.each(["@ts-nocheck", "@TS-NOCHECK", "@ts-ignore", "@ts-expect-error"])(
  "a type error hidden with %s is still an error",
  async (comment) => {
    const hidden = `// ${comment}\nexport const count: number = "one";\n`;
    const { types } = await checkSampleProjectWith({ "src/extra.ts": hidden });

    expect(types).toMatchObject({ passed: false, output: expect.stringContaining("src/extra.ts") });
  },
);

test("a type error hidden inside a multi-line comment is still an error", async () => {
  const hidden = '/*\n@ts-ignore\n*/\nexport const count: number = "one";\n';
  const { types } = await checkSampleProjectWith({ "src/extra.ts": hidden });

  expect(types).toMatchObject({ passed: false, output: expect.stringContaining("src/extra.ts") });
});

test("allows @ts-ignore inside a plain string", async () => {
  const { types } = await checkSampleProjectWith({ "src/extra.ts": 'export const note = "@ts-ignore";\n' });

  expect(types.passed).toBe(true);
});
