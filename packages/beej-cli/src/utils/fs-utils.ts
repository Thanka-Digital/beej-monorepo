import { existsSync, promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { resolveCatalogRefs, type Catalog } from "../catalog.js";

export async function copyLayer(
  src: string,
  dest: string,
  owner: string,
  claimed: Map<string, string>,
  rel = "",
): Promise<void> {
  await fs.mkdir(dest, { recursive: true });
  for (const entry of await fs.readdir(src, { withFileTypes: true })) {
    const name =
      entry.name === "_package.json"
        ? "package.json"
        : entry.name === "_gitignore"
          ? ".gitignore"
          : entry.name;
    const relPath = path.posix.join(rel, name);

    if (entry.isDirectory()) {
      await copyLayer(
        path.join(src, entry.name),
        path.join(dest, name),
        owner,
        claimed,
        relPath,
      );
      continue;
    }
    const prev = claimed.get(relPath);
    if (prev && prev !== "base" && prev !== owner) {
      throw new Error(
        `Template conflict: "${relPath}" is provided by both "${prev}" and "${owner}"`,
      );
    }
    claimed.set(relPath, owner);
    await fs.copyFile(path.join(src, entry.name), path.join(dest, name));
  }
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
  opts: { name: string },
): Promise<void> {
  const pkg = JSON.parse(await fs.readFile(targetPath, "utf-8"));
  resolveCatalogRefs(pkg, catalog);
  pkg.name = opts.name;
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
