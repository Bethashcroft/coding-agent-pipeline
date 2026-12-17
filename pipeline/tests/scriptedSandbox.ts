import type { Sandbox, SandboxResult } from "../src/sandbox/types.ts";

type Round = {
  types?: Partial<SandboxResult>;
  tests?: Partial<SandboxResult>;
  mustFail?: Partial<SandboxResult>;
  hiddenTypes?: Partial<SandboxResult>;
  hidden?: Partial<SandboxResult>;
};

export function scriptedSandbox(...script: Round[]) {
  const rounds: Round[] = [];

  const sandbox: Sandbox = {
    checkReady: async () => {},
    run: async (copy, command) => {
      const scoring = copy.endsWith("-hidden");
      if (!scoring && command.includes("tsc")) rounds.push(script[Math.min(rounds.length, script.length - 1)] ?? {});
      const round = rounds.at(-1);
      if (scoring && command.includes("tsc")) return { exitCode: 0, stdout: "", stderr: "", ...round?.hiddenTypes };
      if (command.includes("tsc")) return { exitCode: 0, stdout: "", stderr: "", ...round?.types };
      if (command.includes("must fail")) {
        return { exitCode: 1, stdout: testReport({ failed: 3 }), stderr: "", ...round?.mustFail };
      }
      if (isHiddenTestRun(command)) {
        return { exitCode: 0, stdout: testReport({ passed: 3 }), stderr: "", ...round?.hidden };
      }
      return { exitCode: 0, stdout: testReport({ passed: 1 + rounds.length }), stderr: "", ...round?.tests };
    },
  };

  return { rounds, sandbox };
}

export function isHiddenTestRun(command: string): boolean {
  return /vitest run '?tests\//.test(command) && !command.includes("must fail");
}

export function testReport({ passed = 0, failed = 0, skipped = 0, todo = 0 }): string {
  return JSON.stringify({
    numPassedTests: passed,
    numFailedTests: failed,
    numPendingTests: skipped,
    numTodoTests: todo,
    success: failed === 0,
  });
}
