import { expect, test } from "vitest";
import { createReviewer } from "../src/agents/reviewer.ts";
import { createTester } from "../src/agents/tester.ts";
import { createWriter } from "../src/agents/writer.ts";
import { scriptedSandbox } from "./scriptedSandbox.ts";

test("the tester may change an old test only where the task changes what it checks", () => {
  const { instructions } = createTester("", scriptedSandbox().sandbox);

  expect(instructions).toContain("Leave the tests that are already there alone, unless the task changes the behaviour one of them checks.");
  expect(instructions).toContain("Never weaken, skip or remove a test to make it pass.");
});

test("the reviewer checks that old tests changed only where the task changes what they check", () => {
  expect(createReviewer("").instructions).toContain("An old test may change only where the task changes the behaviour it checks.");
});

test("the writer still can't touch the tests", () => {
  expect(createWriter("").tools.map((tool) => tool.definition.name)).toEqual(["list_files", "read_file", "write_file", "delete_file"]);
  expect(createWriter("").instructions).toContain("You can only change files in src.");
});
