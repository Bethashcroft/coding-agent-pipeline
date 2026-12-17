import { join } from "node:path";
import { openMysql } from "../database/openMysql.ts";
import { runDemo } from "../demo/runDemo.ts";
import { dockerSandbox } from "../sandbox/dockerSandbox.ts";
import { reportSuccess } from "./reportSuccess.ts";

const root = join(import.meta.dirname, "../../..");
delete process.env.ANTHROPIC_API_KEY;

await reportSuccess(runDemo({ root, sandbox: dockerSandbox(), openDatabase: () => openMysql(process.env), print: console.log }));
