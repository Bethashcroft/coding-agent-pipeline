import { serve } from "@hono/node-server";
import { join } from "node:path";
import { connectMysql } from "../../pipeline/src/database/connectMysql.ts";
import { databaseSettings } from "../../pipeline/src/database/databaseSettings.ts";
import { mysqlRunReader } from "../../pipeline/src/database/mysqlRunReader.ts";
import { SetupError } from "../../pipeline/src/setupError.ts";
import { createApp } from "./createApp.ts";

const port = 8080;

try {
  const pool = await connectMysql(databaseSettings(process.env));
  const app = createApp(mysqlRunReader(pool), join(import.meta.dirname, "../dist"));
  serve({ fetch: app.fetch, port, hostname: process.env.DASHBOARD_HOST ?? "127.0.0.1" }, () => {
    console.log(`The dashboard is running. Open http://localhost:${port}`);
  });
} catch (error) {
  console.error(error instanceof SetupError ? error.message : error);
  process.exitCode = 1;
}
