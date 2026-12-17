import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Pool } from "mysql2/promise";

export async function createTables(pool: Pool): Promise<void> {
  const schema = await readFile(join(import.meta.dirname, "schema.sql"), "utf8");
  const statements = schema.split(";").map((statement) => statement.trim());
  for (const statement of statements.filter(Boolean)) await pool.query(statement);
}
