export type SandboxResult = {
  exitCode: number | null;
  stdout: string;
  stderr: string;
};

export type Sandbox = {
  checkReady: () => Promise<void>;
  run: (copy: string, command: string) => Promise<SandboxResult>;
};
