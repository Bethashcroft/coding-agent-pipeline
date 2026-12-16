import { execFile } from "node:child_process";
import { join } from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);

const identity = ["-c", "user.name=Agent pipeline", "-c", "user.email=pipeline@example.invalid"];

export async function git(copy: string, ...command: string[]): Promise<string> {
  return (await gitBytes(copy, ...command)).toString();
}

export async function gitBytes(copy: string, ...command: string[]): Promise<Buffer> {
  const place = [`--git-dir=${join(copy, ".git")}`, `--work-tree=${copy}`];
  const { stdout } = await run("git", [...place, ...identity, ...command], {
    cwd: copy,
    env: { PATH: process.env.PATH, HOME: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" },
    maxBuffer: Infinity,
    encoding: "buffer",
  });
  return stdout;
}
