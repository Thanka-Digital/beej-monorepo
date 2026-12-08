#!/usr/bin/env node

import {
  intro,
  outro,
  text,
  select,
  spinner,
  note,
  confirm,
} from "@clack/prompts";
import color from "picocolors";
import { Command } from "commander";

import path from "node:path";
import { fileURLToPath } from "node:url";
import { promises as fs } from "node:fs";
import {
  copyTemplateFiles,
  extendPackageJson,
  getPackageTemplatePath,
} from "./utils/fs-utils.js";
import { addImportDeclaration, wrapJsxElement } from "./utils/ast-utils.js";
import { PACKAGE_MANIFEST } from "./utils/manifest.js";
import { resolveTargetDir, validateProjectName } from "./utils/path-safety.js";
import { scaffold } from "./scaffold.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Main function to start the cli
 */
async function main() {
  // Creating a command program for terminal result parsing
  const program = new Command();
  program
    .name("beej")
    .description("Scaffold a pre-configured frontend project in seconds")
    .version("0.2.0");

  program.parse(process.argv);

  console.log("");
  intro(color.bgCyan(color.black("  beej-cli  ")));

  // Prompting user for project name
  const projectName = await text({
    message: "Project Name",
    placeholder: "beej-app",
    defaultValue: "beej-app",
    validate(value) {
      if (!value) return;
      return validateProjectName(value);
    },
  });

  if (typeof projectName === "symbol") {
    outro(color.red("❌ Operation cancelled."));
    process.exit(0);
  }

  // Selecting framework
  const framework: string | symbol = await select({
    message: "Select a framework",
    options: [
      { value: "@thanka-digital/beej-react", label: "React (vite)" },
      { value: "@thanka-digital/beej-nextjs", label: "Next.js" },
      { value: "@thanka-digital/beej-vue", label: "Vue" },
      { value: "@thanka-digital/beej-nuxt", label: "Nuxt" },
    ],
  });

  if (typeof framework === "symbol") {
    outro(color.red("❌ Operation cancelled."));
    process.exit(0);
  }

  // Selecting the UI library
  const uiLibrary: string | symbol = await select({
    message: "Select UI library",
    options: [
      { value: "chakra", label: "Chakra UI" },
      { value: "tailwindcss", label: "Tailwind Css" },
      { value: "mantine", label: "Mantine" },
    ],
  });

  if (typeof uiLibrary === "symbol") {
    outro(color.red("❌ Operation cancelled."));
    process.exit(0);
  }

  // Selecting the state management library
  const stateManagement: string | symbol = await select({
    message: "Select a state management library:",
    options: [
      { value: "none", label: "React Context" },
      { value: "zustand", label: "Zustand" },
      { value: "jotai", label: "Jotai" },
      { value: "redux", label: "Redux" },
    ],
  });

  if (typeof stateManagement === "symbol") {
    outro(color.red("Operation cancelled."));
    process.exit(0);
  }

  // Selecting the API management library
  const apiLibrary: string | symbol = await select({
    message: "Select an API management library:",
    options: [
      { value: "axios", label: "Axios" },
      { value: "react-query", label: "TanStack Query (React Query)" },
    ],
  });

  if (typeof apiLibrary === "symbol") {
    outro(color.red("Operation cancelled."));
    process.exit(0);
  }

  // * Scaffolding
  let targetDir: string;
  try {
    targetDir = resolveTargetDir(process.cwd(), projectName as string);
  } catch (err: any) {
    outro(color.red(`❌ ${err.message}`));
    process.exit(1);
  }

  let directoryExists = false;
  try {
    await fs.access(targetDir);
    directoryExists = true;
  } catch {
    directoryExists = false;
  }

  if (directoryExists) {
    const existingFolderAction = await select({
      message: `Directory "${projectName}" already exists. How would you like to proceed?`,
      options: [
        {
          value: "overwrite",
          label:
            "Overwrite (Delete existing folder and start completely fresh)",
        },
        {
          value: "merge",
          label: "Merge (Add template into the folder as it is)",
        },
        {
          value: "cancel",
          label: "Cancel",
        },
      ],
    });

    if (
      existingFolderAction === "cancel" ||
      typeof existingFolderAction === "symbol"
    ) {
      outro(color.red("❌ Operation cancelled."));
      process.exit(0);
    }

    if (existingFolderAction === "overwrite") {
      const sure = await confirm({
        message: `This will permanently delete ${targetDir}. Continue?`,
        initialValue: false,
      });
      if (sure !== true) {
        outro(color.red("❌ Operation cancelled."));
        process.exit(0);
      }
      const cleanSpinner = spinner();
      cleanSpinner.start("Clearing existing directory structure...");

      try {
        await fs.rm(targetDir, { recursive: true, force: true });
        cleanSpinner.stop("Existing directory cleared successfully!");
      } catch (err: any) {
        cleanSpinner.stop("Failed to clear directory.");
        console.error(color.red(`Error removing folder: ${err.message}`));
        process.exit(1);
      }
    }
  }

  const templateDir = getPackageTemplatePath(framework, "templates");

  const s = spinner();
  s.start("Scaffolding your project...");

  try {
    await scaffold({
      targetDir,
      framework: framework as string,
      uiLibrary: uiLibrary as string,
      stateManagement: stateManagement as string,
      apiLibrary: apiLibrary as string,
      onProgress: (m) => s.message(m),
    });
    s.stop("Successfully created!");
  } catch (error: any) {
    s.stop("Scaffolding failed.");
    console.error(color.red(`\nError writing files: ${error.message}`), error);
    process.exit(1);
  }

  note(
    `cd ${projectName}\npnpm install\npnpm dev`,
    "Next Steps to get started:",
  );

  outro(color.green("🚀 Your project is ready to go!"));
}

main().catch((err) => {
  console.error(color.red(`An unexpected error occurred: ${err.message}`), err);
  process.exit(1);
});
