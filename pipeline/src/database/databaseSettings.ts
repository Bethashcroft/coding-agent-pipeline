import { SetupError } from "../setupError.ts";
import type { DatabaseSettings } from "./types.ts";

export const localHosts = ["127.0.0.1", "localhost", "::1", "mysql"];

export function databaseSettings(environment: NodeJS.ProcessEnv): DatabaseSettings {
  const password = passwordFrom(environment.MYSQL_PASSWORD);
  delete environment.MYSQL_PASSWORD;

  return {
    host: hostFrom(environment.MYSQL_HOST?.trim() || undefined),
    port: portFrom(environment.MYSQL_PORT?.trim() || undefined),
    user: "pipeline",
    password,
    database: "pipeline",
  };
}

function passwordFrom(password = ""): string {
  if (!password.trim()) throw new SetupError("Copy .env.example to .env and set MYSQL_PASSWORD in it.");
  if (password.includes("$")) throw new SetupError("MYSQL_PASSWORD can't contain $, because Docker Compose reads it differently.");
  return password;
}

function hostFrom(host = "127.0.0.1"): string {
  if (localHosts.includes(host)) return host;
  throw new SetupError(`MYSQL_HOST must be MySQL on this computer or in Docker Compose: ${localHosts.join(", ")}.`);
}

function portFrom(text = "3306"): number {
  const port = Number(text);
  if (Number.isInteger(port) && port > 0 && port < 65_536) return port;
  throw new SetupError("MYSQL_PORT in .env must be a port number, such as 3306.");
}
