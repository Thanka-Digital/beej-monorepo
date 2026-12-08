import path from "node:path";
import {
  addCatalogDependencies,
  copyLayer,
  finalizePackageJson,
} from "./utils/fs-utils.js";
import { resolveSelection } from "./registry/resolve.js";
import { loadRegistry, Registry } from "./registry/load.js";
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { renderAppProviders } from "./render-provider.js";

export interface ScaffoldOptions {
  projectName: string;
  targetDir: string;
  framework: string;
  features: string[];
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

  await copyLayer(path.join(fw.dir, "base"), opts.targetDir, "base", claimed);
  log("Base template files scaffolded successfully!");

  const pkgPath = path.join(opts.targetDir, "package.json");
  for (const feature of features) {
    log(`Configuring ${feature.label}....`);
    for (const sub of ["files", `files.${fw.id}`]) {
      const src = path.join(feature.dir, sub);
      if (existsSync(src))
        await copyLayer(src, opts.targetDir, feature.id, claimed);
    }
    await addCatalogDependencies(pkgPath, feature);
  }

  const providers = features
    .filter((f) => f.provider)
    .sort((a, b) => a.provider!.order - b.provider!.order)
    .map((f) => ({ component: f.provider!.component, from: f.provider!.from }));
  await writeFile(
    path.join(opts.targetDir, "src", "AppProviders.tsx"),
    renderAppProviders(providers),
    "utf-8",
  );

  // const appTsx = path.join(opts.targetDir, "src", "App.tsx");
  // const withProvider = features
  //   .filter((f) => f.provider)
  //   .sort((a, b) => a.provider!.order - b.provider!.order);
  // for (const f of withProvider) {
  //   await addImportDeclaration(appTsx, f.provider!.from, [
  //     f.provider!.component,
  //   ]);
  //   await wrapJsxElement(appTsx, "h1", f.provider!.component);
  // }

  await finalizePackageJson(pkgPath, reg.catalog, opts.projectName);

  const htmlPath = path.join(opts.targetDir, "index.html");
  if (existsSync(htmlPath)) {
    const html = await readFile(htmlPath, "utf-8");
    await writeFile(
      htmlPath,
      html.replace("<title>base</title>", `<title>${opts.projectName}</title>`),
      "utf-8",
    );
  }
}
