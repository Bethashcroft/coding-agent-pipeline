import { cp } from "node:fs/promises";
import { join } from "node:path";
import { expect, test } from "vitest";
import { runDemo } from "../src/demo/runDemo.ts";
import { dockerSandbox } from "../src/sandbox/dockerSandbox.ts";
import { memoryDatabase } from "../tests/memoryDatabase.ts";
import { temporaryFolder } from "../tests/temporaryFolder.ts";

const repo = join(import.meta.dirname, "../..");

test("the demo catches a real bug with real tests, fixes it, passes the hidden tests and says it is scripted", async () => {
  const root = await temporaryFolder();
  await cp(join(repo, "evals"), join(root, "evals"), { recursive: true });
  await cp(join(repo, "sample-project"), join(root, "sample-project"), { recursive: true });
  const lines: string[] = [];
  const saved = memoryDatabase();
  const succeeded = await runDemo({
    root,
    sandbox: dockerSandbox(),
    openDatabase: async () => saved.database,
    print: (line) => lines.push(line),
    secondsBetweenReplies: 0,
  });
  const output = lines.join("\n");

  expect(succeeded).toBe(true);
  expect(output).toMatch(/^This is a demo\. The agents' replies were written in advance/);
  expect(output).toMatch(/Loop 1[^]*reviewer: Sent back[^]*Loop 2[^]*reviewer: Approved/);
  expect(output).toMatch(/checks: types passed, tests failed[^]*checks: types passed, tests passed/);
  expect(output).toContain("Cost: $0.0000");
  expect(output).toMatch(/branch agents\/demo-buy-one-get-one in \.work.demo-buy-one-get-one-\d+\nHidden tests: passed \(14 passed, 0 failed, 0 skipped\)\n/);
  expect(output).toMatch(/^buy-one-get-one +passed +14\/14 +2 +0 +\$0\.0000 +\d+s$/m);
  expect(output).toMatch(/Passed 1 of 1 tasks\. Cost \$0\.0000\. Time \d+s\.\nSaved in MySQL as eval run 1\.\n\nThis was a demo\. [^\n]+$/);
  expect(saved.evalRuns).toMatchObject([{ label: "Demo", scripted: true, ending: "finished", reason: "1 of 1 tasks passed." }]);
  expect(saved.runs).toMatchObject([
    { task: "buy-one-get-one", scripted: true, evalRunId: 1, result: { ending: "approved" }, hiddenTests: { loop: 2, tests: { passed: true } } },
  ]);
});
