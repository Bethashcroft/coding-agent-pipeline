import { createServer } from "node:net";
import type { Pool, PoolConnection } from "mysql2/promise";
import { expect, test, vi } from "vitest";
import { connectMysql } from "../src/database/connectMysql.ts";
import { databaseSettings } from "../src/database/databaseSettings.ts";
import { hideFolder } from "../src/database/hideFolder.ts";
import { inTransaction } from "../src/database/writeRows.ts";
import { SetupError } from "../src/setupError.ts";

async function closedPort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as { port: number };
  await new Promise((resolve) => server.close(resolve));
  return port;
}

test("reads the MySQL settings and takes the password out of the environment", () => {
  const environment: NodeJS.ProcessEnv = { MYSQL_PASSWORD: "local-password", MYSQL_PORT: "3307", OTHER: "kept" };

  expect(databaseSettings(environment)).toEqual({
    host: "127.0.0.1",
    port: 3307,
    user: "pipeline",
    password: "local-password",
    database: "pipeline",
  });
  expect(environment).toEqual({ MYSQL_PORT: "3307", OTHER: "kept" });
});

test("uses port 3306 and the host it is given", () => {
  expect(databaseSettings({ MYSQL_PASSWORD: "p", MYSQL_HOST: "mysql" })).toMatchObject({ host: "mysql", port: 3306 });
  expect(databaseSettings({ MYSQL_PASSWORD: "p", MYSQL_HOST: "", MYSQL_PORT: "" })).toMatchObject({ host: "127.0.0.1", port: 3306 });
});

test("refuses a password with a $ in it, because Docker Compose would read it differently", () => {
  expect(() => databaseSettings({ MYSQL_PASSWORD: "pa$word" })).toThrow(/MYSQL_PASSWORD can't contain \$/);
});

test.each(["db.example.com", "10.0.0.5"])("only connects to MySQL on this computer or in Docker Compose, not %s", (host) => {
  expect(() => databaseSettings({ MYSQL_PASSWORD: "p", MYSQL_HOST: host })).toThrow(/MYSQL_HOST/);
});

test("asks for a password when there isn't one", () => {
  expect(() => databaseSettings({})).toThrow(SetupError);
  expect(() => databaseSettings({ MYSQL_PASSWORD: " " })).toThrow(/Copy \.env\.example to \.env/);
});

test.each(["abc", "0", "70000", "33.5"])("refuses the port %s", (port) => {
  expect(() => databaseSettings({ MYSQL_PASSWORD: "p", MYSQL_PORT: port })).toThrow(/MYSQL_PORT/);
});

test("says how to start MySQL when nothing is listening", async () => {
  const settings = { host: "127.0.0.1", port: await closedPort(), user: "pipeline", password: "p", database: "pipeline" };
  const connecting = connectMysql(settings);

  await expect(connecting).rejects.toThrow(SetupError);
  await expect(connecting).rejects.toThrow("docker compose up --detach --wait mysql");
});

test("hides a folder however its slashes are written", () => {
  const folder = "C:\\Users\\someone\\repo";

  expect(hideFolder(`at ${folder}\\.work and C:/Users/someone/repo/src`, folder)).toBe("at .\\.work and ./src");
  expect(hideFolder("nothing to hide", folder)).toBe("nothing to hide");
  expect(hideFolder("in c:/users/someone/repo/src", folder)).toBe("in ./src");
  expect(hideFolder("in C:/Users/someone/.docker", "C:\\Users\\someone", "~")).toBe("in ~/.docker");
  expect(hideFolder("in C:\\Users\\someone\\.docker", "C:/Users/someone", "~")).toBe("in ~\\.docker");
  expect(hideFolder("nothing to hide", "")).toBe("nothing to hide");
  expect(hideFolder("at /work/file.ts", "/", "~")).toBe("at /work/file.ts");
  expect(hideFolder("at C:\\work\\file.ts", "\\", "~")).toBe("at C:\\work\\file.ts");
  expect(hideFolder("at C:\\work\\file.ts", "C:\\", "~")).toBe("at C:\\work\\file.ts");
  expect(hideFolder("https://example.com", "//", "~")).toBe("https://example.com");
});

test("destroys a database connection instead of releasing it when rollback fails", async () => {
  const connection = {
    beginTransaction: vi.fn(async () => {}),
    commit: vi.fn(async () => {}),
    rollback: vi.fn(async () => {
      throw new Error("rollback failed");
    }),
    release: vi.fn(),
    destroy: vi.fn(),
  } as unknown as PoolConnection;
  const pool = { getConnection: vi.fn(async () => connection) } as unknown as Pool;

  await expect(inTransaction(pool, () => Promise.reject(new Error("query failed")))).rejects.toThrow("query failed");
  expect(connection.destroy).toHaveBeenCalledTimes(1);
  expect(connection.release).not.toHaveBeenCalled();
});
