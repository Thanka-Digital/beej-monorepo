import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { loadRegistry, type Registry } from "./registry/load.js";
import { resolveSelection } from "./registry/resolve.js";
import type { Contribution } from "./registry/schema.js";
import { applySlots } from "./slots/apply.js";
import {
  addCatalogDependencies,
  copyLayer,
  finalizePackageJson,
} from "./utils/fs-utils.js";

export interface ScaffoldOptions {
  projectName: string;
  targetDir: string;
  framework: string;
  features: string[]; // feature ids, e.g. ["chakra", "zustand", "axios"]
  onProgress?: (message: string) => void;
}

export async function scaffold(
  opts: ScaffoldOptions,
  reg: Registry = loadRegistry(),
): Promise<void> {
  const log = opts.onProgress ?? (() => {});
  const features = resolveSelection(reg, opts.framework, opts.features);
  const fw = reg.frameworks.find((f) => f.id === opts.framework)!;
  const claimed = new Map<string, string>();
  const contributions = new Map<string, Contribution[]>();

  await copyLayer(path.join(fw.dir, "base"), opts.targetDir, "base", claimed);
  log("Base template files scaffolded successfully!");

  const pkgPath = path.join(opts.targetDir, "package.json");
  for (const feature of features) {
    const entry = feature.frameworks[fw.id]!;
    log(`Configuring ${feature.label}...`);

    for (const sub of ["files", `files.${fw.id}`]) {
      const src = path.join(feature.dir, sub);
      if (existsSync(src))
        await copyLayer(src, opts.targetDir, feature.id, claimed);
    }

    await addCatalogDependencies(pkgPath, entry);

    for (const [slot, items] of Object.entries(entry.contributes)) {
      contributions.set(slot, [...(contributions.get(slot) ?? []), ...items]);
    }
  }

  // Fills every declared slot, including empty ones, and fails on leftover markers.
  await applySlots({
    targetDir: opts.targetDir,
    slots: fw.slots,
    contributions,
  });

  await finalizePackageJson(pkgPath, reg.catalog, { name: opts.projectName });

  const htmlPath = path.join(opts.targetDir, "index.html");
  if (existsSync(htmlPath)) {
    const html = await readFile(htmlPath, "utf-8");
    // projectName is validated to [a-z0-9._-], so no HTML escaping is needed
    await writeFile(
      htmlPath,
      html.replace("<title>base</title>", `<title>${opts.projectName}</title>`),
      "utf-8",
    );
  }
}
