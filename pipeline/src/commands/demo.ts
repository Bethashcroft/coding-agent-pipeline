import { join } from "node:path";
import { runDemo } from "../demo/runDemo.ts";
import { dockerSandbox } from "../sandbox/dockerSandbox.ts";
import { reportSuccess } from "./reportSuccess.ts";

const root = join(import.meta.dirname, "../../..");

await reportSuccess(runDemo({ root, sandbox: dockerSandbox(), print: console.log }));
