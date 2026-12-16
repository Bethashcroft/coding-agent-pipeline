import { execFileSync, spawn } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { type AddressInfo, createServer } from "node:net";
import { join } from "node:path";
import { expect, onTestFinished, test, vi } from "vitest";
import { dockerSandbox } from "../src/sandbox/dockerSandbox.ts";
import { SetupError } from "../src/setupError.ts";
import { createCopy } from "../src/workspace/createCopy.ts";
import { temporaryFolder } from "../tests/temporaryFolder.ts";

async function smallCopy() {
  const copy = join(await temporaryFolder(), "copy");
  await createCopy(await temporaryFolder({ "src/index.ts": "original\n" }), copy);
  return copy;
}

function docker(...command: string[]) {
  return execFileSync("docker", command, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
}

function sandboxes(...filters: string[]) {
  const listed = docker("ps", "--quiet", "--filter", "ancestor=coding-agent-pipeline-sandbox", ...filters);
  return new Set(listed.split("\n").filter(Boolean));
}

test("gives the command every file in the copy, saved or not, and none of Git's", async () => {
  const copy = await smallCopy();
  await writeFile(join(copy, "src/new.ts"), "new\n");
  const result = await dockerSandbox().run(copy, "cat src/index.ts src/new.ts; ls -A");

  expect(result).toEqual({ exitCode: 0, stdout: "original\nnew\nsrc\n", stderr: "" });
});

test("leaves the copy alone whatever the command does", async () => {
  const copy = await smallCopy();
  await dockerSandbox().run(copy, "echo changed > src/index.ts");

  expect(await readFile(join(copy, "src/index.ts"), "utf8")).toBe("original\n");
});

test("has no network, no special powers and nowhere else to write", async () => {
  const command = `node -p "Object.keys(os.networkInterfaces()).join()"
    id -u
    grep -E 'CapBnd|NoNewPrivs' /proc/self/status
    touch /work/node_modules/x`;
  const result = await dockerSandbox().run(await smallCopy(), command);

  expect(result.stdout).toBe("lo\n1000\nCapBnd:\t0000000000000000\nNoNewPrivs:\t1\n");
  expect(result.stderr).toContain("Read-only file system");
  expect(result.exitCode).toBe(1);
});

test("never passes on the environment", async () => {
  onTestFinished(() => void vi.unstubAllEnvs());
  vi.stubEnv("ANTHROPIC_API_KEY", "made-up-key");
  const result = await dockerSandbox().run(await smallCopy(), "env");

  expect(result.stdout).toContain("PATH=");
  expect(result.stdout).not.toMatch(/made-up-key|ANTHROPIC/);
});

test.each([
  { problem: "never ends", command: "while true; do :; done", message: /longer than 3 seconds/ },
  { problem: "never stops printing", command: "yes", message: /printed too much/ },
])("stops a command that $problem and removes its container", async ({ command, message }) => {
  const before = sandboxes("--all");
  const result = await dockerSandbox({ secondsAllowed: 3 }).run(await smallCopy(), command);

  expect(result).toMatchObject({ exitCode: null, stderr: expect.stringMatching(message) });
  expect(sandboxes("--all").difference(before).size).toBe(0);
});

test("a command stops by itself when the pipeline is killed", async () => {
  const before = sandboxes("--all");
  const pipeline = spawn(process.execPath, [join(import.meta.dirname, "slowStop.ts"), await smallCopy()]);
  const started = await vi.waitUntil(() => [...sandboxes().difference(before)][0], { timeout: 20_000, interval: 200 });
  pipeline.kill("SIGKILL");
  onTestFinished(() => void docker("rm", "--force", started));

  await vi.waitUntil(() => !sandboxes().has(started), { timeout: 20_000, interval: 500 });
});

test.each([
  { problem: "processes", command: "for i in $(seq 300); do sleep 2 & done" },
  { problem: "disk space", command: "head -c 100000000 /dev/zero > big" },
])("limits $problem", async ({ command }) => {
  const result = await dockerSandbox().run(await smallCopy(), command);

  expect(result.exitCode).toBeGreaterThan(0);
});

test("limits memory, with no swap to spill into", async () => {
  const command = "cat /sys/fs/cgroup/memory.max /sys/fs/cgroup/memory.swap.max";
  const result = await dockerSandbox().run(await smallCopy(), command);

  expect(result.stdout).toBe(`${1024 ** 3}\n0\n`);
});

test("a Docker problem is an error, never a failed command", async () => {
  onTestFinished(() => void vi.unstubAllEnvs());
  const copy = await smallCopy();
  vi.stubEnv("DOCKER_HOST", "tcp://127.0.0.1:1");

  await expect(dockerSandbox().checkReady()).rejects.toThrow(SetupError);
  await expect(dockerSandbox().run(copy, "true")).rejects.toThrow(/sandbox/);
});

test("a container that can't start is an error, never a failed command", async () => {
  const image = "coding-agent-pipeline-empty";
  execFileSync("docker", ["build", "--quiet", "--tag", image, "-"], { input: "FROM scratch\nLABEL empty=yes\n" });
  onTestFinished(() => void docker("rmi", "--force", image));

  await expect(dockerSandbox({ image }).run(await smallCopy(), "true")).rejects.toThrow(/sandbox/);
});

test("gives up when Docker never answers", async () => {
  const silent = createServer((socket) => socket.on("error", () => {})).listen(0, "127.0.0.1");
  onTestFinished(() => {
    vi.unstubAllEnvs();
    silent.close();
  });
  const copy = await smallCopy();
  vi.stubEnv("DOCKER_HOST", `tcp://127.0.0.1:${(silent.address() as AddressInfo).port}`);
  const sandbox = dockerSandbox({ secondsToAnswer: 2 });

  await expect(sandbox.checkReady()).rejects.toThrow(SetupError);
  await expect(sandbox.run(copy, "true")).rejects.toThrow(/sandbox/);
});

test("keeps Docker's proxy settings out, because they can hold a password", async () => {
  const proxy = "http://someone:made-up-password@proxy.invalid";
  const proxies = { default: { httpProxy: proxy, httpsProxy: proxy, ftpProxy: proxy, allProxy: proxy, noProxy: proxy } };
  const engine = docker("context", "inspect", "--format", "{{.Endpoints.docker.Host}}");
  const settings = await temporaryFolder({ "config.json": JSON.stringify({ proxies }) });
  onTestFinished(() => void vi.unstubAllEnvs());
  vi.stubEnv("DOCKER_HOST", engine);
  vi.stubEnv("DOCKER_CONFIG", settings);
  const result = await dockerSandbox().run(await smallCopy(), "env");

  expect(result.stdout).toContain("PATH=");
  expect(result.stdout).not.toContain("made-up-password");
});

test("says it is ready when the image is there", async () => {
  await expect(dockerSandbox().checkReady()).resolves.toBeUndefined();
});
