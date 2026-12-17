import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { promisify } from "node:util";
import { SetupError } from "../setupError.ts";
import { packFiles } from "../workspace/packFiles.ts";
import { containerSettings, sandboxLabel, unpackAndRun } from "./containerSettings.ts";
import { startContainer } from "./startContainer.ts";
import type { Sandbox } from "./types.ts";

const runProgram = promisify(execFile);

const extraSecondsToStop = 5;

export function dockerSandbox({
  image = "coding-agent-pipeline-sandbox",
  secondsAllowed = 60,
  secondsToAnswer = 30,
} = {}): Sandbox {
  const docker = async (...command: string[]) => {
    const limits = { timeout: secondsToAnswer * 1000, killSignal: "SIGKILL" } as const;
    return (await runProgram("docker", command, limits)).stdout;
  };

  const checkReady = async () => {
    try {
      await docker("image", "inspect", image);
    } catch {
      throw new SetupError("Start Docker, then build the sandbox: npm run sandbox");
    }
    await docker("container", "prune", "--force", `--filter=label=${sandboxLabel}`, "--filter=until=10m").catch(() => {});
  };

  const createContainer = async (command: string) => {
    const name = `sandbox-${randomUUID()}`;
    const work = unpackAndRun(command, secondsAllowed + extraSecondsToStop);
    await docker("create", ...containerSettings(name), image, ...work).catch((error) => {
      throw new Error("The sandbox could not be created", { cause: error });
    });
    return name;
  };

  const exitCodeOf = async (name: string) => {
    const state = await docker("inspect", "--format={{.State.Status}} {{.State.ExitCode}}", name);
    const [status, exitCode] = state.trim().split(" ");
    if (status !== "exited") throw new Error(`The sandbox did not run the command. Its container is ${status}.`);
    return Number(exitCode);
  };

  const run: Sandbox["run"] = async (copy, command) => {
    const files = await packFiles(copy);
    const name = await createContainer(command);
    try {
      const { stopped, stdout, stderr } = await startContainer(name, files, secondsAllowed);
      if (stopped) return { exitCode: null, stdout, stderr: `${stderr}\nStopped. ${stopped}` };
      return { exitCode: await exitCodeOf(name), stdout, stderr };
    } finally {
      await docker("rm", "--force", name).catch(() => {});
    }
  };

  return { checkReady, run };
}
