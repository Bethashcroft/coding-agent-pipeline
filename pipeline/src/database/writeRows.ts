import type { Connection, Pool, PoolConnection, ResultSetHeader } from "mysql2/promise";

type Value = string | number | boolean | Date | null;
type Row = Record<string, Value>;

export async function insert(database: Connection, table: string, row: Row): Promise<number> {
  const columns = Object.keys(row);
  const places = columns.map(() => "?").join(", ");
  const sql = `INSERT INTO ${table} (${columns.join(", ")}) VALUES (${places})`;
  const [result] = await database.execute<ResultSetHeader>(sql, Object.values(row));
  return result.insertId;
}

export async function update(database: Connection, table: string, id: number, row: Row): Promise<void> {
  const changes = Object.keys(row).map((column) => `${column} = ?`).join(", ");
  await database.execute(`UPDATE ${table} SET ${changes} WHERE id = ?`, [...Object.values(row), id]);
}

export async function inTransaction(pool: Pool, work: (connection: PoolConnection) => Promise<void>): Promise<void> {
  const connection = await pool.getConnection();
  let broken = false;
  try {
    await connection.beginTransaction();
    await work(connection);
    await connection.commit();
  } catch (error) {
    await connection.rollback().catch(() => {
      broken = true;
    });
    throw error;
  } finally {
    if (broken) connection.destroy();
    else connection.release();
  }
}
