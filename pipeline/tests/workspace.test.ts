import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, onTestFinished, test, vi } from "vitest";
import { SetupError } from "../src/setupError.ts";
import { commitWork } from "../src/workspace/commitWork.ts";
import { createCopy } from "../src/workspace/createCopy.ts";
import { git } from "../src/workspace/git.ts";
import { showDiff } from "../src/workspace/showDiff.ts";
import { temporaryFolder } from "./temporaryFolder.ts";

async function copyOfSmallProject() {
  const project = await temporaryFolder({
    "src/index.ts": "export {};\n",
    "src/dist/helper.ts": "export const helper = 1;\n",
    "package.json": "{}\n",
    ".env": "SECRET=1\n",
    "dist/index.js": "",
    "node_modules/thing/index.js": "",
  });
  const copy = join(await temporaryFolder(), "copy");
  await createCopy(project, copy);
  return { project, copy };
}

describe("workspace", { timeout: 20_000 }, () => {
  test("copies the project without hidden, built or installed files", async () => {
    const { copy } = await copyOfSmallProject();

    expect(await readFile(join(copy, "src/index.ts"), "utf8")).toBe("export {};\n");
    expect(await readFile(join(copy, "src/dist/helper.ts"), "utf8")).toBe("export const helper = 1;\n");
    expect(["package.json", ".env", "dist", "node_modules"].map((path) => existsSync(join(copy, path)))).toEqual([
      true,
      false,
      false,
      false,
    ]);
  });

  test("a new copy has no changes", async () => {
    const { copy } = await copyOfSmallProject();

    expect(await showDiff(copy)).toBe("");
  });

  test("shows new and changed files, and leaves the original alone", async () => {
    const { project, copy } = await copyOfSmallProject();
    await writeFile(join(copy, "src/index.ts"), "export const a = 1;\n");
    await writeFile(join(copy, "src/new.ts"), "export const b = 2;\n");
    const diff = await showDiff(copy);

    expect(diff).toContain("-export {};\n+export const a = 1;");
    expect(diff).toContain("+++ b/src/new.ts\n@@ -0,0 +1 @@\n+export const b = 2;");
    expect(await readFile(join(project, "src/index.ts"), "utf8")).toBe("export {};\n");
  });

  test("refuses to copy over a folder that already exists", async () => {
    const { project, copy } = await copyOfSmallProject();

    await expect(createCopy(project, copy)).rejects.toThrow();
  });

  test("keeps working in the copy when the environment points Git somewhere else", async () => {
    const elsewhere = await temporaryFolder();
    onTestFinished(() => void vi.unstubAllEnvs());
    vi.stubEnv("GIT_DIR", join(elsewhere, "git"));
    vi.stubEnv("GIT_INDEX_FILE", join(elsewhere, "index"));
    vi.stubEnv("GIT_OBJECT_DIRECTORY", join(elsewhere, "objects"));
    const { copy } = await copyOfSmallProject();
    await writeFile(join(copy, "src/new.ts"), "");

    expect(await showDiff(copy)).toContain("src/new.ts");
    expect(["git", "index", "objects"].filter((name) => existsSync(join(elsewhere, name)))).toEqual([]);
  });

  test("ignores the Git settings of whoever runs it", async () => {
    const home = await temporaryFolder({
      ".gitconfig": "[diff]\n  noprefix = true\n",
      ".config/git/attributes": "* -diff\n",
    });
    onTestFinished(() => void vi.unstubAllEnvs());
    vi.stubEnv("HOME", home);
    vi.stubEnv("USERPROFILE", home);
    vi.stubEnv("HOMEDRIVE", home.slice(0, 2));
    vi.stubEnv("HOMEPATH", home.slice(2));
    const { copy } = await copyOfSmallProject();
    await writeFile(join(copy, "src/new.ts"), "export const b = 2;\n");

    expect(await showDiff(copy)).toContain("+++ b/src/new.ts\n@@ -0,0 +1 @@\n+export const b = 2;");
    expect(await git(copy, "config", "--list", "--show-scope")).not.toMatch(/^(system|global)/m);
  });

  test("refuses an invalid branch name before committing", async () => {
    const { copy } = await copyOfSmallProject();
    await writeFile(join(copy, "src/new.ts"), "export const b = 2;\n");

    await expect(commitWork(copy, "../escape")).rejects.toThrow(SetupError);
    await expect(commitWork(copy, "bad name")).rejects.toThrow(SetupError);
  });
});
