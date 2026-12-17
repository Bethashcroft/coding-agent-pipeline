import { connectMysql } from "./connectMysql.ts";
import { databaseSettings } from "./databaseSettings.ts";
import { mysqlDatabase } from "./mysqlDatabase.ts";
import type { Database } from "./types.ts";

export async function openMysql(environment: NodeJS.ProcessEnv): Promise<Database> {
  return mysqlDatabase(await connectMysql(databaseSettings(environment)));
}
