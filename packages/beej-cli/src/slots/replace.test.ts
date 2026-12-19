import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { applyNameReplacements } from "./replace.js";

let dir: string;
beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "beej-repl-"));
  await writeFile(path.join(dir, "index.html"), "<title>Vite App</title>\n");
});
afterEach(() => rm(dir, { recursive: true, force: true }));

describe("applyNameReplacements", () => {
  it("replaces the text and fills in {name}", async () => {
    await applyNameReplacements(
      dir,
      [
        {
          file: "index.html",
          find: "<title>Vite App</title>",
          with: "<title>{name}</title>",
        },
      ],
      "my-app",
    );
    expect(await readFile(path.join(dir, "index.html"), "utf-8")).toBe(
      "<title>my-app</title>\n",
    );
  });

  it("fails when the text is not found", async () => {
    await expect(
      applyNameReplacements(
        dir,
        [{ file: "index.html", find: "nope", with: "x" }],
        "my-app",
      ),
    ).rejects.toThrow(/not found/);
  });

  it("fails when the file is missing", async () => {
    await expect(
      applyNameReplacements(
        dir,
        [{ file: "missing.html", find: "a", with: "b" }],
        "my-app",
      ),
    ).rejects.toThrow(/does not exist/);
  });

  it("refuses files outside the project", async () => {
    await expect(
      applyNameReplacements(
        dir,
        [{ file: "../x.html", find: "a", with: "b" }],
        "my-app",
      ),
    ).rejects.toThrow(/outside/);
  });
});
