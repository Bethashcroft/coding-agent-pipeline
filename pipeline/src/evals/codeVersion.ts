import { execFile } from "node:child_process";
import { dirname } from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);

export async function codeVersion(root: string): Promise<string> {
  const git = async (...command: string[]) => {
    const options = { cwd: root, env: { ...process.env, GIT_CEILING_DIRECTORIES: dirname(root) } };
    return (await run("git", command, options)).stdout.trim();
  };

  try {
    const commit = await git("rev-parse", "--short=12", "HEAD");
    return (await git("status", "--porcelain")) === "" ? commit : `${commit} with changes`;
  } catch {
    return "not in Git";
  }
}
