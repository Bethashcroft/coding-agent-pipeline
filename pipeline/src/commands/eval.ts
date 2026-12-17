import { join } from "node:path";
import { openMysql } from "../database/openMysql.ts";
import { runEval } from "../evals/runEval.ts";
import { dockerSandbox } from "../sandbox/dockerSandbox.ts";
import { connectWithKey } from "./connect.ts";
import { reportSuccess } from "./reportSuccess.ts";

const evalRun = runEval({
  root: join(import.meta.dirname, "../../.."),
  names: process.argv.slice(2),
  connect: () => connectWithKey(process.env),
  sandbox: dockerSandbox(),
  openDatabase: () => openMysql(process.env),
  print: console.log,
});

await reportSuccess(evalRun);
