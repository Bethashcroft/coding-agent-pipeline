import { join, resolve } from "node:path";
import { connectMysql } from "../database/connectMysql.ts";
import { databaseSettings } from "../database/databaseSettings.ts";
import { mysqlDatabase } from "../database/mysqlDatabase.ts";
import { mysqlRunReader } from "../database/mysqlRunReader.ts";
import { writeStaticApi } from "../demo/exportDemo.ts";
import { runDemo } from "../demo/runDemo.ts";
import { dockerSandbox } from "../sandbox/dockerSandbox.ts";
import { SetupError } from "../setupError.ts";
import { reportSuccess } from "./reportSuccess.ts";

const root = join(import.meta.dirname, "../../..");
delete process.env.ANTHROPIC_API_KEY;

async function exportDemo(): Promise<boolean> {
  const target = process.argv[2];
  if (!target) throw new SetupError("Give an output folder: node pipeline/src/commands/exportDemo.ts <folder>");

  const settings = databaseSettings(process.env);
  const succeeded = await runDemo({
    root,
    sandbox: dockerSandbox(),
    openDatabase: async () => mysqlDatabase(await connectMysql(settings)),
    print: console.log,
    secondsBetweenReplies: 0,
  });
  if (!succeeded) return false;

  const pool = await connectMysql(settings);
  try {
    await writeStaticApi(mysqlRunReader(pool), resolve(target));
    return true;
  } finally {
    await pool.end().catch(() => {});
  }
}

await reportSuccess(exportDemo());
