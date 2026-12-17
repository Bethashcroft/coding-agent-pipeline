import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, test, vi } from "vitest";
import type { RunReader } from "../../pipeline/src/database/mysqlRunReader.ts";
import { temporaryFolder } from "../../pipeline/tests/temporaryFolder.ts";
import { createApp } from "../server/createApp.ts";
import { evalRun, evalRunSummary, taskRun, taskSummary } from "./fixtures.ts";

function fakeReader(changes: Partial<RunReader> = {}): RunReader {
  return {
    listEvalRuns: async () => [evalRunSummary] as never,
    readEvalRun: async (id) => (id === 1 ? evalRun : null) as never,
    listTaskRuns: async () => [taskSummary] as never,
    readTaskRun: async (id) => (id === 7 ? taskRun : null) as never,
    ...changes,
  };
}

async function get(path: string, reader = fakeReader(), staticFolder?: string) {
  const response = await createApp(reader, staticFolder).request(path);
  return { response, body: response.headers.get("content-type")?.includes("json") ? await response.json() : await response.text() };
}

test.each([
  { path: "/api/eval-runs", expected: [evalRunSummary] },
  { path: "/api/eval-runs/1", expected: evalRun },
  { path: "/api/task-runs", expected: [taskSummary] },
  { path: "/api/task-runs/7", expected: taskRun },
])("answers $path", async ({ path, expected }) => {
  const { response, body } = await get(path);

  expect(response.status).toBe(200);
  expect(body).toEqual(expected);
});

test.each([
  { path: "/api/eval-runs/2", error: "There is no eval run 2." },
  { path: "/api/task-runs/2", error: "There is no task run 2." },
  { path: "/api/nothing-here", error: "There is no such page." },
])("says when $path doesn't exist", async ({ path, error }) => {
  const { response, body } = await get(path);

  expect(response.status).toBe(404);
  expect(body).toEqual({ error });
});

test.each(["abc", "1.5", "-1", "01", "9999999999"])("refuses the run id %s", async (id) => {
  const { response, body } = await get(`/api/task-runs/${id}`);

  expect(response.status).toBe(400);
  expect(body).toEqual({ error: "A run id is a whole number from 1." });
});

test("only reads", async () => {
  const response = await createApp(fakeReader()).request("/api/eval-runs", { method: "POST" });

  expect(response.status).toBe(404);
});

test("keeps what went wrong inside out of the browser", async () => {
  const logged = vi.spyOn(console, "error").mockImplementation(() => {});
  const reader = fakeReader({ listEvalRuns: () => Promise.reject(new Error("Access denied for user 'pipeline'")) });
  const { response, body } = await get("/api/eval-runs", reader);

  expect(response.status).toBe(500);
  expect(body).toEqual({ error: "The dashboard could not read the runs from MySQL." });
  expect(logged).toHaveBeenCalledWith("Access denied for user 'pipeline'");
  logged.mockRestore();
});

test("stops other sites framing the page or running scripts in it", async () => {
  const { response } = await get("/api/eval-runs");
  const policy = response.headers.get("content-security-policy") ?? "";

  expect(response.headers.get("x-content-type-options")).toBe("nosniff");
  expect(policy).toContain("default-src 'self'");
  expect(policy).toContain("script-src 'self'");
  expect(policy).toContain("frame-ancestors 'none'");
});

test("serves the built page and nothing outside it", async () => {
  const root = await temporaryFolder({ "secret.txt": "secret", "dist/index.html": "<h1>Runs</h1>" });
  await mkdir(join(root, "dist", "assets"));
  await writeFile(join(root, "dist", "assets", "page.js"), "run()");

  expect((await get("/", fakeReader(), join(root, "dist"))).body).toBe("<h1>Runs</h1>");
  expect((await get("/assets/page.js", fakeReader(), join(root, "dist"))).response.headers.get("content-type")).toMatch(/javascript/);
  expect((await get("/../secret.txt", fakeReader(), join(root, "dist"))).response.status).toBe(404);
  expect((await get("/%2e%2e/secret.txt", fakeReader(), join(root, "dist"))).response.status).toBe(404);
});
