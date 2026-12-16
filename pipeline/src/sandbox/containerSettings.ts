export const sandboxLabel = "coding-agent-pipeline-sandbox";

const limits = [
  "--network=none",
  "--read-only",
  "--cap-drop=ALL",
  "--security-opt=no-new-privileges",
  "--memory=1g",
  "--memory-swap=1g",
  "--cpus=2",
  "--pids-limit=200",
  "--tmpfs=/tmp:size=64m",
  "--tmpfs=/work/project:size=64m,uid=1000",
];

const proxyNames = ["HTTP_PROXY", "HTTPS_PROXY", "FTP_PROXY", "ALL_PROXY", "NO_PROXY"];
const noProxies = proxyNames.flatMap((name) => [`--env=${name}=`, `--env=${name.toLowerCase()}=`]);

export function containerSettings(name: string): string[] {
  return ["--interactive", "--pull=never", `--name=${name}`, `--label=${sandboxLabel}`, ...limits, ...noProxies];
}

export function unpackAndRun(command: string, secondsAllowed: number): string[] {
  return ["timeout", "--signal=KILL", `${secondsAllowed}`, "sh", "-c", 'tar -x && sh -c "$0"', command];
}
