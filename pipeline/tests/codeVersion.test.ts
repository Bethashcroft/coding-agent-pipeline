import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { codeVersion } from "../src/evals/codeVersion.ts";
import { createCopy } from "../src/workspace/createCopy.ts";
import { temporaryFolder } from "./temporaryFolder.ts";

async function repository(): Promise<string> {
  const folder = join(await temporaryFolder(), "repository");
  await createCopy(await temporaryFolder({ "file.txt": "one\n" }), folder);
  return folder;
}

describe("code version", { timeout: 20_000 }, () => {
  test("is the commit the code is at", async () => {
    expect(await codeVersion(await repository())).toMatch(/^[0-9a-f]{12}$/);
  });

  test("says when the code has changes that aren't committed", async () => {
    const folder = await repository();
    await writeFile(join(folder, "file.txt"), "two\n");

    expect(await codeVersion(folder)).toMatch(/^[0-9a-f]{12} with changes$/);
  });

  test("is not in Git when the folder isn't the top of a repository", async () => {
    const inside = join(await repository(), "inside");
    await mkdir(inside);

    expect(await codeVersion(inside)).toBe("not in Git");
    expect(await codeVersion(await temporaryFolder())).toBe("not in Git");
  });
});
