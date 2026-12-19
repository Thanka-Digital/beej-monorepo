import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { getTemplateRoot } from "./utils/fs-utils.js";

export type Catalog = Record<string, string>;

function readCatalogFile(file: string): Catalog {
  const deps: Catalog = {
    ...JSON.parse(readFileSync(file, "utf-8")).dependencies,
  };
  for (const [name, range] of Object.entries(deps)) {
    if (range.startsWith("catalog:")) {
      throw new Error(
        `${file}: "${name}" must be a real version range, not "${range}"`,
      );
    }
  }
  return deps;
}

export function loadCatalog(root = getTemplateRoot()): Catalog {
  return readCatalogFile(path.join(root, "catalog", "package.json"));
}

/**
 * The shared catalog plus the framework's own overrides (frameworks/<id>/catalog.json).
 * Use an override only when two frameworks genuinely need different ranges of one package.
 */
export function loadFrameworkCatalog(
  shared: Catalog,
  frameworkDir: string,
): Catalog {
  const file = path.join(frameworkDir, "catalog.json");
  return existsSync(file) ? { ...shared, ...readCatalogFile(file) } : shared;
}

export function resolveCatalogRefs(pkg: any, catalog: Catalog): void {
  for (const section of ["dependencies", "devDependencies"] as const) {
    const deps: Record<string, string> | undefined = pkg[section];
    if (!deps) continue;
    for (const [name, range] of Object.entries(deps)) {
      if (range !== "catalog:") continue;
      const version = catalog[name];
      if (!version)
        throw new Error(
          `"${name}" is used by a template but is missing from catalog/package.json`,
        );
      deps[name] = version;
    }
    pkg[section] = Object.fromEntries(
      Object.entries(deps).sort(([a], [b]) => a.localeCompare(b)),
    );
  }
}
