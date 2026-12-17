import { expect, test } from "vitest";
import { describeCounts, describeCost, describeDuration, describeEnding, describeEvalTask } from "../src/format.ts";
import { taskSummary } from "./fixtures.ts";

test.each([
  { start: "2026-12-17T13:00:00.000Z", end: "2026-12-17T13:00:04.400Z", text: "4s" },
  { start: "2026-12-17T13:00:00.000Z", end: "2026-12-17T13:01:05.000Z", text: "1m 5s" },
  { start: "2026-12-17T13:00:00.000Z", end: "2026-12-17T14:02:00.000Z", text: "62m 0s" },
  { start: "2026-12-17T13:00:00.000Z", end: null, text: "Not finished" },
])("describes the time from $start to $end", ({ start, end, text }) => {
  expect(describeDuration(start, end)).toBe(text);
});

test("describes cost to the same places as the command line", () => {
  expect(describeCost(0.024)).toBe("$0.0240");
  expect(describeCost(0)).toBe("$0.0000");
});

test.each([
  { ending: "approved", text: "Approved" },
  { ending: "loop_limit", text: "Loop limit" },
  { ending: "cost_cap", text: "Cost cap" },
  { ending: "nothing_changed", text: "Nothing changed" },
  { ending: "agent_stopped", text: "Agent stopped" },
  { ending: "error", text: "Error" },
  { ending: "finished", text: "Finished" },
  { ending: null, text: "Not finished" },
  { ending: "something_new", text: "something_new" },
])("names the ending $ending", ({ ending, text }) => {
  expect(describeEnding(ending)).toBe(text);
});

test("describes test counts", () => {
  expect(describeCounts({ passed: 22, failed: 1, skipped: 0 })).toBe("22 passed, 1 failed");
  expect(describeCounts({ passed: 3, failed: 0, skipped: 2 })).toBe("3 passed, 2 skipped");
  expect(describeCounts(null)).toBe("");
});

test("only says hidden tests failed when hidden tests actually ran", () => {
  expect(describeEvalTask({ ...taskSummary, ending: "approved", passed: false, hiddenTests: null })).toBe("Approved");
  expect(describeEvalTask({ ...taskSummary, ending: "approved", passed: false })).toBe("Failed the hidden tests");
  expect(describeEvalTask({ ...taskSummary, ending: "approved", passed: true })).toBe("Passed");
});
