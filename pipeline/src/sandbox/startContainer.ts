import { execFile } from "node:child_process";
import { promisify } from "node:util";

const runProgram = promisify(execFile);

const mostOutputInBytes = 2_000_000;

type Started = { stopped?: string; stdout: string; stderr: string };

type ProgramError = { code?: number | string | null; killed?: boolean; stdout: string; stderr: string };

export async function startContainer(name: string, files: Buffer, secondsAllowed: number): Promise<Started> {
  const running = runProgram("docker", ["start", "--attach", "--interactive", name], {
    timeout: secondsAllowed * 1000,
    killSignal: "SIGKILL",
    maxBuffer: mostOutputInBytes,
  });
  running.child.stdin?.on("error", () => {});
  running.child.stdin?.end(files);

  return running.catch((error: ProgramError) => {
    const { code, killed, stdout, stderr } = error;
    if (typeof code === "number") return { stdout, stderr };
    if (code === "ERR_CHILD_PROCESS_STDIO_MAXBUFFER") return { stopped: "It printed too much.", stdout, stderr };
    if (killed) return { stopped: `It ran for longer than ${secondsAllowed} seconds.`, stdout, stderr };
    throw error;
  });
}
