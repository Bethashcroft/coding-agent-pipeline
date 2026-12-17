import { createPool, type Pool } from "mysql2/promise";
import { SetupError } from "../setupError.ts";
import { createTables } from "./createTables.ts";
import type { DatabaseSettings } from "./types.ts";

const notRunning = ["ECONNREFUSED", "ECONNRESET", "ETIMEDOUT", "ENOTFOUND", "EAI_AGAIN", "PROTOCOL_CONNECTION_LOST"];

export async function connectMysql(settings: DatabaseSettings): Promise<Pool> {
  const local = { allowPublicKeyRetrieval: true, timezone: "Z", decimalNumbers: true, connectTimeout: 5000, connectionLimit: 4 } as const;
  const pool = createPool({ ...settings, ...local });
  try {
    await createTables(pool);
    return pool;
  } catch (error) {
    await pool.end().catch(() => {});
    throw explain(error);
  }
}

function explain(error: unknown): unknown {
  const code = (error as { code?: unknown } | null)?.code;
  if (typeof code === "string" && notRunning.includes(code)) {
    return new SetupError("MySQL isn't running. Start it with: docker compose up --detach --wait mysql");
  }
  if (code === "ER_ACCESS_DENIED_ERROR") {
    return new SetupError("MySQL refused the password. MYSQL_PASSWORD in .env must match the one MySQL was first started with.");
  }
  return error;
}
