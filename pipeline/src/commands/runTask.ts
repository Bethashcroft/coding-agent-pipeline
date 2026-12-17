import { join } from "node:path";
import { openMysql } from "../database/openMysql.ts";
import { dockerSandbox } from "../sandbox/dockerSandbox.ts";
import { connectWithKey } from "./connect.ts";
import { reportSuccess } from "./reportSuccess.ts";
import { runCommand } from "./runCommand.ts";

const command = runCommand({
  root: join(import.meta.dirname, "../../.."),
  taskName: process.argv[2],
  connect: () => connectWithKey(process.env),
  sandbox: dockerSandbox(),
  openDatabase: () => openMysql(process.env),
  print: console.log,
});

await reportSuccess(command);
