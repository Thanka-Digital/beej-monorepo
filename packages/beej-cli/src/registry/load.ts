import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import type { z } from "zod";
import { loadCatalog, loadFrameworkCatalog, type Catalog } from "../catalog.js";
import { getTemplateRoot } from "../utils/fs-utils.js";
import { featureSchema, frameworkSchema } from "./schema.js";

export type FrameworkDef = z.infer<typeof frameworkSchema> & { dir: string };
export type FeatureDef = z.infer<typeof featureSchema> & { dir: string };
export interface Registry {
  root: string;
  /** Shared catalog */
  catalog: Catalog;
  /** Shared catalog + each framework's overrides, keyed by framework id */
  catalogs: Record<string, Catalog>;
  frameworks: FrameworkDef[];
  features: FeatureDef[];
}

function parse<T extends z.ZodType>(schema: T, file: string): z.infer<T> {
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(file, "utf-8"));
  } catch (e) {
    throw new Error(`Cannot read ${file}: ${(e as Error).message}`);
  }
  const result = schema.safeParse(raw);
  if (!result.success) {
    const issues = result.error.issues
      .map((i) => `  - ${i.path.join(".") || "(root)"}: ${i.message}`)
      .join("\n");
    throw new Error(`Invalid descriptor ${file}:\n${issues}`);
  }
  return result.data;
}

const subdirs = (p: string) =>
  existsSync(p)
    ? readdirSync(p, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => d.name)
    : [];

export function loadRegistry(root = getTemplateRoot()): Registry {
  const catalog = loadCatalog(root);

  const frameworks: FrameworkDef[] = subdirs(path.join(root, "frameworks")).map(
    (name) => {
      const dir = path.join(root, "frameworks", name);
      const def = parse(frameworkSchema, path.join(dir, "framework.json"));
      if (def.id !== name)
        throw new Error(
          `frameworks/${name}: id "${def.id}" must match the folder name`,
        );
      if (!existsSync(path.join(dir, "base")))
        throw new Error(`frameworks/${name}: missing base/ folder`);
      return { ...def, dir };
    },
  );

  const features: FeatureDef[] = [];
  for (const category of subdirs(path.join(root, "features"))) {
    for (const name of subdirs(path.join(root, "features", category))) {
      const dir = path.join(root, "features", category, name);
      const def = parse(featureSchema, path.join(dir, "feature.json"));
      if (def.id !== name || def.category !== category) {
        throw new Error(
          `features/${category}/${name}: id and category must match the folder path`,
        );
      }
      features.push({ ...def, dir });
    }
  }

  const catalogs = Object.fromEntries(
    frameworks.map((fw) => [fw.id, loadFrameworkCatalog(catalog, fw.dir)]),
  );

  const reg: Registry = { root, catalog, catalogs, frameworks, features };
  validate(reg);
  return reg;
}

function validate(reg: Registry): void {
  for (const fw of reg.frameworks) validateSlots(fw);

  const ids = new Set<string>();
  for (const f of reg.features) {
    if (ids.has(f.id)) throw new Error(`Duplicate feature id "${f.id}"`);
    ids.add(f.id);
  }

  for (const f of reg.features) {
    for (const [fwId, entry] of Object.entries(f.frameworks)) {
      const fw = reg.frameworks.find((x) => x.id === fwId);
      if (!fw)
        throw new Error(
          `Feature "${f.id}" targets unknown framework "${fwId}"`,
        );
      if (!fw.categories.some((c) => c.id === f.category)) {
        throw new Error(
          `Framework "${fwId}" has no "${f.category}" category (needed by "${f.id}")`,
        );
      }

      for (const overlay of entry.overlays ?? []) {
        if (!existsSync(path.join(f.dir, overlay))) {
          throw new Error(
            `Feature "${f.id}" (${fwId}): overlay folder "${overlay}" does not exist`,
          );
        }
      }

      for (const dep of [...entry.dependencies, ...entry.devDependencies]) {
        if (!reg.catalogs[fwId]?.[dep]) {
          throw new Error(
            `Feature "${f.id}" (${fwId}) needs "${dep}", which is in neither catalog/package.json nor frameworks/${fwId}/catalog.json`,
          );
        }
      }

      for (const [slotName, items] of Object.entries(entry.contributes)) {
        const slot = fw.slots[slotName];
        if (!slot) {
          throw new Error(
            `Feature "${f.id}" contributes to slot "${slotName}", which framework "${fwId}" does not declare`,
          );
        }
        for (const item of items) {
          const isString = typeof item === "string";
          if (slot.kind === "lines" && !isString) {
            throw new Error(
              `Feature "${f.id}" (${fwId}): slot "${slotName}" is a "lines" slot and takes strings`,
            );
          }
          if (slot.kind === "wrap" && isString) {
            throw new Error(
              `Feature "${f.id}" (${fwId}): slot "${slotName}" is a "wrap" slot and takes objects`,
            );
          }
        }
      }
    }

    for (const ref of [...f.requires, ...f.conflicts]) {
      if (!ids.has(ref))
        throw new Error(
          `Feature "${f.id}" references unknown feature "${ref}"`,
        );
    }
  }
}

/** Every declared slot has its marker exactly once in the base file; every replacement's text exists. */
function validateSlots(fw: FrameworkDef): void {
  for (const r of fw.nameReplacements) {
    const file = path.join(fw.dir, "base", r.file);
    if (!existsSync(file) || !readFileSync(file, "utf-8").includes(r.find)) {
      throw new Error(
        `Framework "${fw.id}": nameReplacement text "${r.find}" not found in base/${r.file}`,
      );
    }
  }

  for (const [name, slot] of Object.entries(fw.slots)) {
    const file = path.join(fw.dir, "base", slot.file);
    if (!existsSync(file)) {
      throw new Error(
        `Framework "${fw.id}" slot "${name}": base/${slot.file} does not exist`,
      );
    }
    const hits = readFileSync(file, "utf-8")
      .split(/\r?\n/)
      .filter((line) => line.trim() === slot.marker.trim()).length;
    if (hits !== 1) {
      throw new Error(
        `Framework "${fw.id}" slot "${name}": expected exactly one "${slot.marker}" in base/${slot.file}, found ${hits}`,
      );
    }
  }
}
