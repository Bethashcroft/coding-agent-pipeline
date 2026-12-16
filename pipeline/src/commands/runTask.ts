import { join } from "node:path";
import { dockerSandbox } from "../sandbox/dockerSandbox.ts";
import { SetupError } from "../setupError.ts";
import { runCommand } from "./runCommand.ts";

const command = {
  root: join(import.meta.dirname, "../../.."),
  taskName: process.argv[2],
  environment: process.env,
  sandbox: dockerSandbox(),
  print: console.log,
};

const succeeded = await runCommand(command).catch((error) => {
  if (!(error instanceof SetupError)) throw error;
  console.error(error.message);
  return false;
});

if (!succeeded) process.exitCode = 1;
