import { expect, test } from "vitest";
import { loadJson } from "../src/loadJson.ts";

const answer = (status: number, body: unknown) => async () => new Response(JSON.stringify(body), { status });

test("gives back the data", async () => {
  expect(await loadJson("/api/eval-runs", new AbortController().signal, answer(200, [1, 2]))).toEqual({ state: "loaded", data: [1, 2] });
});

test("gives back the server's reason when it refuses", async () => {
  const loaded = await loadJson("/api/eval-runs/2", new AbortController().signal, answer(404, { error: "There is no eval run 2." }));

  expect(loaded).toEqual({ state: "failed", message: "There is no eval run 2." });
});

test("says when the server can't be reached", async () => {
  const unreachable = async (): Promise<Response> => {
    throw new TypeError("fetch failed");
  };

  expect(await loadJson("/api/eval-runs", new AbortController().signal, unreachable)).toEqual({
    state: "failed",
    message: "The dashboard server could not be reached. Is it running?",
  });
});

test("says when the answer isn't JSON", async () => {
  const html = async () => new Response("<html>", { status: 502 });

  expect(await loadJson("/api/eval-runs", new AbortController().signal, html)).toEqual({
    state: "failed",
    message: "The dashboard server answered with an error (502).",
  });
});
