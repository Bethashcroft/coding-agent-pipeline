import { join } from "node:path";
import { connectMysql } from "../../pipeline/src/database/connectMysql.ts";
import { databaseSettings } from "../../pipeline/src/database/databaseSettings.ts";
import { mysqlRunReader } from "../../pipeline/src/database/mysqlRunReader.ts";
import { SetupError } from "../../pipeline/src/setupError.ts";
import { createApp } from "./createApp.ts";
import { startServer } from "./startServer.ts";

const port = 8080;

try {
  const pool = await connectMysql(databaseSettings(process.env));
  const app = createApp(mysqlRunReader(pool), join(import.meta.dirname, "../dist"));
  const hostname = process.env.DASHBOARD_HOST ?? "127.0.0.1";
  const running = await startServer({ app, port, hostname, onClose: () => pool.end() });
  const stop = () => {
    process.off("SIGINT", stop);
    process.off("SIGTERM", stop);
    void running.close().catch((error) => {
      console.error(error);
      process.exitCode = 1;
    });
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  console.log(`The dashboard is running. Open http://localhost:${running.port}`);
} catch (error) {
  console.error(error instanceof SetupError ? error.message : error);
  process.exitCode = 1;
}
