import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout } from "node:timers/promises";
import type { TestProject } from "vitest/node";
import { connectMysql } from "../src/database/connectMysql.ts";
import type { DatabaseSettings } from "../src/database/types.ts";
import { SetupError } from "../src/setupError.ts";

declare module "vitest" {
  export interface ProvidedContext {
    mysql: DatabaseSettings;
  }
}

const secondsToStart = 180;

function docker(...command: string[]): string {
  return execFileSync("docker", command, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
}

function composeImage(): string {
  const compose = readFileSync(join(import.meta.dirname, "../../compose.yaml"), "utf8");
  const image = compose.match(/^\s+image: (mysql:\S+)$/m)?.[1];
  if (!image) throw new Error("compose.yaml has no MySQL image");
  return image;
}

export default async function startMysql(project: TestProject) {
  const name = `pipeline-test-mysql-${randomUUID()}`;
  const password = randomUUID();
  docker(
    "run",
    "--detach",
    "--rm",
    `--name=${name}`,
    "--label=coding-agent-pipeline-test",
    "--tmpfs=/var/lib/mysql",
    "--publish=127.0.0.1::3306",
    "--env=MYSQL_RANDOM_ROOT_PASSWORD=yes",
    "--env=MYSQL_DATABASE=pipeline",
    "--env=MYSQL_USER=pipeline",
    `--env=MYSQL_PASSWORD=${password}`,
    composeImage(),
  );
  const stop = () => docker("rm", "--force", name);

  try {
    const port = Number(docker("port", name, "3306/tcp").split(":").at(-1));
    const settings = { host: "127.0.0.1", port, user: "pipeline", password, database: "pipeline" };
    await waitFor(settings);
    project.provide("mysql", settings);
  } catch (error) {
    stop();
    throw error;
  }
  return stop;
}

async function waitFor(settings: DatabaseSettings) {
  const deadline = Date.now() + secondsToStart * 1000;
  while (true) {
    try {
      return await (await connectMysql(settings)).end();
    } catch (error) {
      if (!(error instanceof SetupError) || Date.now() > deadline) throw error;
      await setTimeout(1000);
    }
  }
}
