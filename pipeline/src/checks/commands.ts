export const typeCheck = `if grep -rnEi '(^|//|/\\*|\\*)[[:space:]]*@ts-(nocheck|ignore|expect-error)' src tests; then
  echo 'Remove these comments. They hide type errors.'
  exit 1
fi
tsc --noEmit --pretty false`;

export const runTests = vitest();

export function runTestFile(file: string): string {
  return vitest(file);
}

export function runTestsThatMustFail(name: string): string {
  return `cat > tests/${name}.test.ts <<'END'
import { expect, test } from "vitest";
import "../src/index.ts";

test("toBe must fail", () => { expect(1).toBe(2); });
test("toEqual must fail", () => { expect({ a: 1 }).toEqual({ a: 2 }); });
test("toThrow must fail", () => { expect(() => {}).toThrow(); });
END
${vitest(`tests/${name}.test.ts`)}`;
}

function vitest(file = ""): string {
  const target = file ? ` '${file.replaceAll("'", "'\\''")}'` : "";
  return `vitest run${target} --allowOnly=false --fsModuleCache=false \\
  --reporter=default --reporter=json --outputFile.json=/tmp/results.json >&2
code=$?
cat /tmp/results.json
exit $code`;
}
