import path from "node:path";
import { addImportDeclaration, wrapJsxElement } from "./utils/ast-utils.js";
import {
  copyTemplateFiles,
  extendPackageJson,
  getTemplateRoot,
} from "./utils/fs-utils.js";
import { PACKAGE_MANIFEST } from "./utils/manifest.js";

export interface ScaffoldOptions {
  targetDir: string;
  framework: string;
  uiLibrary: string;
  stateManagement: string;
  apiLibrary: string;
  onProgress?: (message: string) => void;
}

const FEATURE_DIR: Record<string, string> = {
  chakra: "ui/chakra",
  mantine: "ui/mantine",
  tailwindcss: "ui/tailwindcss",
  jotai: "state/jotai",
  redux: "state/redux",
  zustand: "state/zustand",
};

export async function scaffold(opts: ScaffoldOptions): Promise<void> {
  const { targetDir, framework, uiLibrary, stateManagement, apiLibrary } = opts;
  const log = opts.onProgress ?? (() => {});
  // const templateDir = getPackageTemplatePath(framework, "templates");
  const root = getTemplateRoot();
  const featureFiles = (id: string) =>
    path.join(root, "features", FEATURE_DIR[id], "files");

  // * Copying the base framework template
  // await copyTemplateFiles(`${templateDir}/base`, targetDir);
  await copyTemplateFiles(
    path.join(root, "frameworks", framework, "base"),
    targetDir,
  );
  log("Base template files scaffolded successfully!");

  const targetPackageJson = path.join(targetDir, "package.json");
  const targetAppTsx = path.join(targetDir, "src", "App.tsx");

  // * Check for state managment option and apply files accordingly
  if (stateManagement !== "none") {
    // await copyTemplateFiles(
    //   `${templateDir}/extensions/${stateManagement}`,
    //   targetDir,
    // );
    await copyTemplateFiles(featureFiles(stateManagement), targetDir);
  }

  if (stateManagement === "jotai") {
    log("Configuring Jotai state management...");

    await addImportDeclaration(targetAppTsx, "./provider/JotaiProvider", [
      "JotaiProvider",
    ]);
    await wrapJsxElement(targetAppTsx, "h1", "JotaiProvider");
  } else if (stateManagement === "zustand") {
    log("Configuring Zustand...");
  } else if (stateManagement === "redux") {
    log("Configuring Zustand...");

    await addImportDeclaration(targetAppTsx, "./provider/ReduxProvider", [
      "ReduxProvider",
    ]);
    await wrapJsxElement(targetAppTsx, "h1", "ReduxProvider");
  }

  if (stateManagement !== "none") {
    await extendPackageJson(
      targetPackageJson,
      PACKAGE_MANIFEST[stateManagement],
    );
  }

  // * Copying files as per the UI library option selection
  // await copyTemplateFiles(`${templateDir}/extensions/${uiLibrary}`, targetDir);
  await copyTemplateFiles(featureFiles(uiLibrary), targetDir);
  if (uiLibrary === "mantine") {
    log("Configuring Mantine UI Library...");

    await addImportDeclaration(targetAppTsx, "./provider/MantineProvider", [
      "MProvider",
    ]);
    await wrapJsxElement(targetAppTsx, "h1", "MProvider");
  } else if (uiLibrary === "chakra") {
    log("Configuring Chakra UI Library...");

    await addImportDeclaration(targetAppTsx, "./provider/ChakraProvider", [
      "CProvider",
    ]);
    await wrapJsxElement(targetAppTsx, "h1", "CProvider");
  }
  await extendPackageJson(targetPackageJson, PACKAGE_MANIFEST[uiLibrary]);

  if (apiLibrary === "axios") {
    log("Configuring Axios API clients...");
  }

  await extendPackageJson(targetPackageJson, PACKAGE_MANIFEST[apiLibrary]);
}
