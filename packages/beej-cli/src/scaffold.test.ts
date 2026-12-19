import { createHash } from "node:crypto";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it } from "vitest";
import { scaffold } from "./scaffold.js";

const UI = ["chakra", "tailwindcss", "mantine"];
const STATE = ["none", "zustand", "jotai", "redux"];
const API = ["axios", "tanstack-query"];
const combos = UI.flatMap((ui) =>
  STATE.flatMap((state) => API.map((api) => ({ ui, state, api }))),
);

async function walk(dir: string, base = dir): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      Object.assign(out, await walk(full, base));
    } else {
      const rel = path.relative(base, full).split(path.sep).join("/");
      const hash = createHash("sha1")
        .update(await readFile(full))
        .digest("hex")
        .slice(0, 10);
      out[rel] = hash;
    }
  }
  return out;
}

it.each(combos)("scaffolds $ui + $state + $api", async ({ ui, state, api }) => {
  const dir = await mkdtemp(path.join(tmpdir(), "beej-snap-"));
  const targetDir = path.join(dir, "app");
  try {
    await scaffold({
      projectName: "beej-app",
      targetDir,
      framework: "react-vite",
      features: [ui, ...(state === "none" ? [] : [state]), api],
    });
    const files = await walk(targetDir);
    // package.json is compared as parsed JSON so diffs show versions, not hashes
    delete files["package.json"];
    const packageJson = JSON.parse(
      await readFile(path.join(targetDir, "package.json"), "utf-8"),
    );
    const textFile = /\.(tsx?|jsx?|mjs|vue|svelte|astro|json|html|css)$/;
    for (const rel of Object.keys(files)) {
      if (!textFile.test(rel)) continue;
      const text = await readFile(path.join(targetDir, rel), "utf-8");
      expect(text, rel).not.toContain("@beej:");
    }
    expect({ files, packageJson }).toMatchSnapshot();
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
