import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Pool, RowDataPacket } from "mysql2/promise";
import { SetupError } from "../setupError.ts";

export async function createTables(pool: Pool): Promise<void> {
  const schema = await readFile(join(import.meta.dirname, "schema.sql"), "utf8");
  const statements = schema.split(";").map((statement) => statement.trim());
  for (const statement of statements.filter(Boolean)) await pool.query(statement);
  await checkColumns(pool, schema);
}

async function checkColumns(pool: Pool, schema: string): Promise<void> {
  const sql = "SELECT TABLE_NAME, COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE()";
  const [rows] = await pool.query<RowDataPacket[]>(sql);
  const found = new Set(rows.map((row) => `${row.TABLE_NAME}.${row.COLUMN_NAME}`));
  const missing = columnsIn(schema).filter((column) => !found.has(column));
  if (missing.length === 0) return;

  throw new SetupError(
    `MySQL has tables from an older version of this project. They have no ${missing.join(", ")}.\nTo start again with empty tables, run: docker compose down --volumes`,
  );
}

function columnsIn(schema: string): string[] {
  const tables = [...schema.matchAll(/CREATE TABLE IF NOT EXISTS (\w+) \(([^;]*)\)/g)];
  return tables.flatMap(([, table, body]) =>
    [...(body ?? "").matchAll(/^\s+([a-z_]+) [A-Z]/gm)].map(([, column]) => `${table}.${column}`),
  );
}
