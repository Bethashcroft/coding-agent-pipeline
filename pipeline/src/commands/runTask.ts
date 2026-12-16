import { join } from "node:path";
import { dockerSandbox } from "../sandbox/dockerSandbox.ts";
import { connectWithKey } from "./connect.ts";
import { reportSuccess } from "./reportSuccess.ts";
import { runCommand } from "./runCommand.ts";

const command = runCommand({
  root: join(import.meta.dirname, "../../.."),
  taskName: process.argv[2],
  connect: () => connectWithKey(process.env),
  sandbox: dockerSandbox(),
  print: console.log,
});

await reportSuccess(command);
