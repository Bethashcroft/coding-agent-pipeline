import { expect, test } from "vitest";
import { links, parseRoute } from "../src/route.ts";

test.each([
  { hash: "", route: { page: "home" } },
  { hash: "#", route: { page: "home" } },
  { hash: "#/", route: { page: "home" } },
  { hash: "#/eval-runs/12", route: { page: "evalRun", id: 12 } },
  { hash: "#/task-runs/7", route: { page: "taskRun", id: 7 } },
  { hash: "#/task-runs/0", route: { page: "notFound" } },
  { hash: "#/task-runs/abc", route: { page: "notFound" } },
  { hash: "#/somewhere", route: { page: "notFound" } },
  { hash: "#/eval-runs/12/extra", route: { page: "notFound" } },
])("reads $hash as a page", ({ hash, route }) => {
  expect(parseRoute(hash)).toEqual(route);
});

test("links lead back to the same pages", () => {
  expect(parseRoute(links.evalRun(3))).toEqual({ page: "evalRun", id: 3 });
  expect(parseRoute(links.taskRun(9))).toEqual({ page: "taskRun", id: 9 });
  expect(parseRoute(links.home)).toEqual({ page: "home" });
});
