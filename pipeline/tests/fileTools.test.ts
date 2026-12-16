import { existsSync } from "node:fs";
import { mkdir, readFile, symlink } from "node:fs/promises";
import { join } from "node:path";
import { expect, test } from "vitest";
import { deleteFileTool } from "../src/tools/deleteFile.ts";
import { listFilesTool } from "../src/tools/listFiles.ts";
import { readFileTool } from "../src/tools/readFile.ts";
import { ToolError } from "../src/tools/tool.ts";
import { writeFileTool } from "../src/tools/writeFile.ts";
import { temporaryFolder } from "./temporaryFolder.ts";

const refusedPaths = [
  "../secret.txt",
  "src/../../secret.txt",
  "/etc/passwd",
  "C:/Windows/win.ini",
  "C:secret.txt",
  "..\\secret.txt",
  "src\\index.ts",
  "//server/share/secret.txt",
  ".env",
  ".git/config",
  "src/.git/hooks/pre-commit",
  "src/index.ts:hidden",
  "",
  "src//index.ts",
  "src/index.ts.",
  "src/index.ts/inside.ts",
  "src/aux.ts",
  "src/NUL",
  "src/com1.test.ts",
  "src/prn/index.ts",
];

test("lists files in order and leaves out hidden ones", async () => {
  const folder = await temporaryFolder({ "src/b.ts": "", "src/a.ts": "", "package.json": "", ".git/config": "" });

  expect(await listFilesTool(folder).run({})).toBe("package.json\nsrc/a.ts\nsrc/b.ts");
});

test("reads a file", async () => {
  const folder = await temporaryFolder({ "src/index.ts": "export {};\n" });

  expect(await readFileTool(folder).run({ path: "src/index.ts" })).toBe("export {};\n");
});

test("says a file is missing without showing where the copy is", async () => {
  const folder = await temporaryFolder();
  const reading = readFileTool(folder).run({ path: "src/missing.ts" });

  await expect(reading).rejects.toThrow(new ToolError("There is no file at src/missing.ts"));
});

test("says a folder is not a file", async () => {
  const folder = await temporaryFolder({ "src/index.ts": "" });

  await expect(readFileTool(folder).run({ path: "src" })).rejects.toThrow(ToolError);
  await expect(writeFileTool(folder, "src").run({ path: "src", content: "" })).rejects.toThrow(ToolError);
});

test("refuses to replace a folder with a file", async () => {
  const folder = await temporaryFolder({ "src/rules/a.ts": "" });

  await expect(writeFileTool(folder, "src").run({ path: "src/rules", content: "" })).rejects.toThrow(ToolError);
});

test("writes a file and makes its folders", async () => {
  const folder = await temporaryFolder();
  await writeFileTool(folder, "src").run({ path: "src/rules/new.ts", content: "export {};\n" });

  expect(await readFile(join(folder, "src/rules/new.ts"), "utf8")).toBe("export {};\n");
});

test.each(["tests/index.test.ts", "package.json", "tsconfig.json", "srcs/index.ts", "SRC/index.ts"])(
  "refuses to write %s because it is not in src",
  async (path) => {
    const folder = await temporaryFolder({ [path.toLowerCase()]: "original" });

    await expect(writeFileTool(folder, "src").run({ path, content: "changed" })).rejects.toThrow(ToolError);
    expect(await readFile(join(folder, path.toLowerCase()), "utf8")).toBe("original");
  },
);

test("deletes a file in its own folder and nothing else", async () => {
  const folder = await temporaryFolder({ "src/old.ts": "", "tests/old.test.ts": "" });
  const deleteFile = deleteFileTool(folder, "src");
  await deleteFile.run({ path: "src/old.ts" });

  expect(existsSync(join(folder, "src/old.ts"))).toBe(false);
  await expect(deleteFile.run({ path: "src/old.ts" })).rejects.toThrow(new ToolError("There is no file at src/old.ts"));
  await expect(deleteFile.run({ path: "tests/old.test.ts" })).rejects.toThrow(ToolError);
  await expect(deleteFile.run({ path: "src" })).rejects.toThrow(ToolError);
  expect(existsSync(join(folder, "tests/old.test.ts"))).toBe(true);
});

test.each(refusedPaths)("refuses to read, write or delete %j", async (path) => {
  const folder = await temporaryFolder({ "src/index.ts": "" });

  await expect(deleteFileTool(folder, "src").run({ path })).rejects.toThrow(ToolError);

  await expect(readFileTool(folder).run({ path })).rejects.toThrow(ToolError);
  await expect(writeFileTool(folder, "src").run({ path, content: "" })).rejects.toThrow(ToolError);
});

test("refuses a path too long for the disk", async () => {
  const folder = await temporaryFolder();
  const path = `src/${"a".repeat(5000)}.ts`;

  await expect(readFileTool(folder).run({ path })).rejects.toThrow(ToolError);
  await expect(writeFileTool(folder, "src").run({ path, content: "" })).rejects.toThrow(ToolError);
});

test("refuses to follow a link out of the copy", async () => {
  const outside = await temporaryFolder({ "secret.txt": "secret" });
  const folder = await temporaryFolder();
  await mkdir(join(folder, "src"));
  await symlink(outside, join(folder, "src/link"), "junction");

  await expect(readFileTool(folder).run({ path: "src/link/secret.txt" })).rejects.toThrow(ToolError);
  await expect(
    writeFileTool(folder, "src").run({ path: "src/link/secret.txt", content: "changed" }),
  ).rejects.toThrow(ToolError);
  await expect(deleteFileTool(folder, "src").run({ path: "src/link/secret.txt" })).rejects.toThrow(ToolError);
  expect(await readFile(join(outside, "secret.txt"), "utf8")).toBe("secret");
});

test("explains what is wrong with a badly formed input", async () => {
  const folder = await temporaryFolder();

  await expect(writeFileTool(folder, "src").run({ path: "src/a.ts" })).rejects.toThrow(/content/);
});
