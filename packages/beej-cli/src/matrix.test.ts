import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { enumerateCombos } from "./registry/combos.js";
import { loadRegistry } from "./registry/load.js";
import { scaffold } from "./scaffold.js";

const reg = loadRegistry();

async function allFiles(dir: string, base = dir): Promise<string[]> {
  const out: string[] = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await allFiles(full, base)));
    else out.push(path.relative(base, full).split(path.sep).join("/"));
  }
  return out;
}

const textFile = /\.(tsx?|jsx?|mjs|vue|svelte|astro|json|html|css)$/;

for (const fw of reg.frameworks) {
  const combos = enumerateCombos(reg, fw.id);

  describe(`${fw.id} (${combos.length} combinations)`, () => {
    it.each(
      combos.map((features) => ({
        label: features.join(" + ") || "(base only)",
        features,
      })),
    )("$label", async ({ features }) => {
      const dir = await mkdtemp(path.join(tmpdir(), "beej-matrix-"));
      const targetDir = path.join(dir, "app");
      try {
        await scaffold(
          { projectName: "my-app", targetDir, framework: fw.id, features },
          reg,
        );

        for (const rel of await allFiles(targetDir)) {
          if (!textFile.test(rel)) continue;
          const text = await readFile(path.join(targetDir, rel), "utf-8");
          expect(text, `${rel} still has a marker`).not.toContain("@beej:");
        }
        const pkg = JSON.parse(
          await readFile(path.join(targetDir, "package.json"), "utf-8"),
        );
        expect(JSON.stringify(pkg)).not.toContain("catalog:");
        expect(pkg.name).toBe("my-app");
      } finally {
        await rm(dir, { recursive: true, force: true });
      }
    });
  });
}
