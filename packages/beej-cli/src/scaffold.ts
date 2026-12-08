import path from "node:path";
import { addImportDeclaration, wrapJsxElement } from "./utils/ast-utils.js";
import {
  addCatalogDependencies,
  copyLayer,
  finalizePackageJson,
} from "./utils/fs-utils.js";
import { resolveSelection } from "./registry/resolve.js";
import { loadRegistry, Registry } from "./registry/load.js";
import { existsSync } from "node:fs";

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

  const appTsx = path.join(opts.targetDir, "src", "App.tsx");
  const withProvider = features
    .filter((f) => f.provider)
    .sort((a, b) => a.provider!.order - b.provider!.order);
  for (const f of withProvider) {
    await addImportDeclaration(appTsx, f.provider!.from, [
      f.provider!.component,
    ]);
    await wrapJsxElement(appTsx, "h1", f.provider!.component);
  }

  // const root = getTemplateRoot();
  // const featureFiles = (id: string) =>
  //   path.join(root, "features", FEATURE_DIR[id], "files");

  // // * Copying the base framework template
  // await copyTemplateFiles(
  //   path.join(root, "frameworks", framework, "base"),
  //   targetDir,
  // );
  // log("Base template files scaffolded successfully!");

  // const targetPackageJson = path.join(targetDir, "package.json");
  // const targetAppTsx = path.join(targetDir, "src", "App.tsx");

  // // * Check for state managment option and apply files accordingly
  // if (stateManagement !== "none") {
  //   await copyTemplateFiles(featureFiles(stateManagement), targetDir);
  // }

  // if (stateManagement === "jotai") {
  //   log("Configuring Jotai state management...");

  //   await addImportDeclaration(targetAppTsx, "./provider/JotaiProvider", [
  //     "JotaiProvider",
  //   ]);
  //   await wrapJsxElement(targetAppTsx, "h1", "JotaiProvider");
  // } else if (stateManagement === "zustand") {
  //   log("Configuring Zustand...");
  // } else if (stateManagement === "redux") {
  //   log("Configuring Zustand...");

  //   await addImportDeclaration(targetAppTsx, "./provider/ReduxProvider", [
  //     "ReduxProvider",
  //   ]);
  //   await wrapJsxElement(targetAppTsx, "h1", "ReduxProvider");
  // }

  // if (stateManagement !== "none") {
  //   await addCatalogDependencies(
  //     targetPackageJson,
  //     PACKAGE_MANIFEST[stateManagement],
  //   );
  // }

  // // * Copying files as per the UI library option selection
  // await copyTemplateFiles(featureFiles(uiLibrary), targetDir);
  // if (uiLibrary === "mantine") {
  //   log("Configuring Mantine UI Library...");

  //   await addImportDeclaration(targetAppTsx, "./provider/MantineProvider", [
  //     "MProvider",
  //   ]);
  //   await wrapJsxElement(targetAppTsx, "h1", "MProvider");
  // } else if (uiLibrary === "chakra") {
  //   log("Configuring Chakra UI Library...");

  //   await addImportDeclaration(targetAppTsx, "./provider/ChakraProvider", [
  //     "CProvider",
  //   ]);
  //   await wrapJsxElement(targetAppTsx, "h1", "CProvider");
  // }
  // await addCatalogDependencies(targetPackageJson, PACKAGE_MANIFEST[uiLibrary]);

  // if (apiLibrary === "axios") {
  //   log("Configuring Axios API clients...");
  // }

  // await addCatalogDependencies(targetPackageJson, PACKAGE_MANIFEST[apiLibrary]);

  await finalizePackageJson(pkgPath, reg.catalog);
}
