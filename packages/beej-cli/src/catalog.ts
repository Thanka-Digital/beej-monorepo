import path from "node:path";
import { getTemplateRoot } from "./utils/fs-utils.js";
import { readFile, readFileSync } from "node:fs";

export type Catalog = Record<string, string>;

export function loadCatalog(root = getTemplateRoot()): Catalog {
  const file = path.join(root, "catalog", "package.json");
  const parsedPkg = JSON.parse(readFileSync(file, "utf-8"));
  const deps: Catalog = {
    ...parsedPkg.dependencies,
    ...parsedPkg.devDependencies,
  };
  for (const [name, range] of Object.entries(deps)) {
    if (range.startsWith("contains:")) {
      throw new Error(
        `catalog/package.json: "${name}" must be a real version range, not ${range}`,
      );
    }
  }
  return deps;
}

export function resolveCatalogRefs(pkg: any, catalog: Catalog): void {
  for (const section of ["dependencies", "devDependencies"] as const) {
    const deps: Record<string, string> | undefined = pkg[section];
    if (!deps) continue;
    for (const [name, range] of Object.entries(deps)) {
      if (range !== "catalog:") continue;
      const version = catalog[name];
      if (!version) {
        throw new Error(
          `"${name}" is used by a template but is missing from catalog/pacakge.json`,
        );
      }
      deps[name] = version;
    }
    pkg[section] = Object.fromEntries(
      Object.entries(deps).sort(([a], [b]) => a.localeCompare(b)),
    );
  }
}
