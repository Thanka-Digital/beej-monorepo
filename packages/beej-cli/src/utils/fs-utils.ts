import { existsSync, promises as fs } from "node:fs";
import path from "node:path";
import { DependencyConfig } from "./manifest.js";
import { fileURLToPath } from "node:url";
import { resolveCatalogRefs, type Catalog } from "../catalog.js";

/**
 * Recursively copies a directory's contents to a destination in parallel.
 * @param src The source template directory path
 * @param dest The target project directory path
 */
export async function copyTemplateFiles(
  src: string,
  dest: string,
): Promise<void> {
  await fs.mkdir(dest, { recursive: true });

  const entries = await fs.readdir(src, { withFileTypes: true });

  await Promise.all(
    entries.map(async (entry) => {
      const srcPath = path.join(src, entry.name);

      const targetName =
        entry.name === "_package.json" ? "package.json" : entry.name;
      const destPath = path.join(dest, targetName);

      if (entry.isDirectory()) {
        await copyTemplateFiles(srcPath, destPath);
      } else {
        await fs.copyFile(srcPath, destPath);
      }
    }),
  );
}

/**
 * Safely updates a target package.json file with new dependencies
 * @param targetPath Path to the generated project package.json
 * @param add Record of dependencies and devDependencies
 */
export async function addCatalogDependencies(
  targetPath: string,
  add: { dependencies?: string[]; devDependencies?: string[] },
): Promise<void> {
  const pkg = JSON.parse(await fs.readFile(targetPath, "utf-8"));
  for (const section of ["dependencies", "devDependencies"] as const) {
    for (const name of add[section] ?? []) {
      pkg[section] = { ...(pkg[section] ?? {}), [name]: "catalog:" };
    }
  }
  await fs.writeFile(targetPath, JSON.stringify(pkg, null, 2) + "\n", "utf-8");
}

export async function finalizePackageJson(
  targetPath: string,
  catalog: Catalog,
): Promise<void> {
  const pkg = JSON.parse(await fs.readFile(targetPath, "utf-8"));
  resolveCatalogRefs(pkg, catalog);
  await fs.writeFile(targetPath, JSON.stringify(pkg, null, 2) + "\n", "utf-8");
}

/** Finds the templates folder both when bundled (dist/templates) and when running from src in the monorepo. */
export function getTemplateRoot(): string {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    path.join(here, "templates"),
    path.resolve(here, "../../../beej-templates"),
  ];
  const root = candidates.find((c) => existsSync(path.join(c, "frameworks")));

  if (!root) {
    throw new Error(
      `Template files not found. Looked in:\n${candidates.join("\n")}`,
    );
  }
  return root;
}
