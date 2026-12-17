import { expect, test } from "vitest";
import { dataUrl } from "../src/dataUrl.ts";

test("keeps API paths unchanged for the live server", () => {
  expect(dataUrl("/api/eval-runs", false)).toBe("/api/eval-runs");
  expect(dataUrl("/api/eval-runs/1", false)).toBe("/api/eval-runs/1");
  expect(dataUrl("/api/task-runs", false)).toBe("/api/task-runs");
  expect(dataUrl("/api/task-runs/7", false)).toBe("/api/task-runs/7");
});

test("maps API paths to relative JSON files for the static preview", () => {
  expect(dataUrl("/api/eval-runs", true)).toBe("api/eval-runs.json");
  expect(dataUrl("/api/eval-runs/1", true)).toBe("api/eval-runs/1.json");
  expect(dataUrl("/api/task-runs", true)).toBe("api/task-runs.json");
  expect(dataUrl("/api/task-runs/7", true)).toBe("api/task-runs/7.json");
});
