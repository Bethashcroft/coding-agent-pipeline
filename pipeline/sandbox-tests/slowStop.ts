import { dockerSandbox } from "../src/sandbox/dockerSandbox.ts";

await dockerSandbox({ secondsAllowed: 1 }).run(process.argv[2]!, "while true; do :; done");
