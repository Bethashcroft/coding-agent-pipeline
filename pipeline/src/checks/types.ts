export type TestCounts = {
  passed: number;
  failed: number;
  skipped: number;
};

export type Checks = {
  passed: boolean;
  types: { passed: boolean; output: string };
  tests: { passed: boolean; counts: TestCounts | null; output: string };
};
