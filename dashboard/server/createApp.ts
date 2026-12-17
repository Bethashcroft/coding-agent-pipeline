import { serveStatic } from "@hono/node-server/serve-static";
import { Hono, type Context } from "hono";
import { secureHeaders } from "hono/secure-headers";
import type { RunReader } from "../../pipeline/src/database/mysqlRunReader.ts";
import { runIdPattern } from "../src/route.ts";

const policy = {
  defaultSrc: ["'self'"],
  scriptSrc: ["'self'"],
  styleSrc: ["'self'"],
  imgSrc: ["'self'"],
  connectSrc: ["'self'"],
  objectSrc: ["'none'"],
  baseUri: ["'none'"],
  formAction: ["'none'"],
  frameAncestors: ["'none'"],
};

export function createApp(reader: RunReader, staticFolder?: string): Hono {
  const app = new Hono();
  app.use(secureHeaders({ contentSecurityPolicy: policy, strictTransportSecurity: false }));
  app.get("/api/eval-runs", async (c) => c.json(await reader.listEvalRuns()));
  app.get("/api/eval-runs/:id", (c) => answerRun(c, "eval run", reader.readEvalRun));
  app.get("/api/task-runs", async (c) => c.json(await reader.listTaskRuns()));
  app.get("/api/task-runs/:id", (c) => answerRun(c, "task run", reader.readTaskRun));
  if (staticFolder) app.get("*", serveStatic({ root: staticFolder }));
  app.notFound((c) => c.json({ error: "There is no such page." }, 404));
  app.onError((error, c) => {
    console.error(error.message);
    return c.json({ error: "The dashboard could not read the runs from MySQL." }, 500);
  });
  return app;
}

async function answerRun(c: Context, kind: string, read: (id: number) => Promise<unknown>) {
  const id = c.req.param("id") ?? "";
  if (!runIdPattern.test(id)) return c.json({ error: "A run id is a whole number from 1." }, 400);

  const run = await read(Number(id));
  return run ? c.json(run) : c.json({ error: `There is no ${kind} ${id}.` }, 404);
}
