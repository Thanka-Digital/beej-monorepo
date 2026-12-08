import type z from "zod";
import { featureSchema, frameworkSchema } from "./schema.js";
import { loadCatalog, type Catalog } from "../catalog.js";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { getTemplateRoot } from "../utils/fs-utils.js";
import path from "node:path";

export type FrameworkDef = z.infer<typeof frameworkSchema> & { dir: string };
export type FeatureDef = z.infer<typeof featureSchema> & { dir: string };
export interface Registry {
  root: string;
  catalog: Catalog;
  frameworks: FrameworkDef[];
  features: FeatureDef[];
}

function parse<T extends z.ZodType>(scehma: T, file: string): z.infer<T> {
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(file, "utf-8"));
  } catch (e) {
    throw new Error(`Cannot read ${file}: ${(e as Error).message}`);
  }
  const result = scehma.safeParse(raw);
  if (!result.success) {
    const issues = result.error.issues
      .map((i) => ` - ${i.path.join(".") || "(root)"}: ${i.message}`)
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

  const frameworks = subdirs(path.join(root, "frameworks")).map((name) => {
    const dir = path.join(root, "frameworks", name);
    const def = parse(frameworkSchema, path.join(dir, "framework.json"));
    if (def.id !== name)
      throw new Error(
        `frameworks/${name}: id "${def.id} must match the folder name`,
      );
    if (!existsSync(path.join(dir, "base")))
      throw new Error(`frameworks/${name}: missing base/ folder`);
    return { ...def, dir };
  });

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

  validate({ root, catalog, frameworks, features });
  return { root, catalog, frameworks, features };
}

function validate(reg: Registry): void {
  const ids = new Set<string>();
  for (const f of reg.features) {
    if (ids.has(f.id)) throw new Error(`Duplicate feature id "${f.id}"`);
    ids.add(f.id);
  }
  for (const f of reg.features) {
    for (const fw of f.frameworks) {
      const def = reg.frameworks.find((x) => x.id === fw);
      if (!def)
        throw new Error(`Feature "${f.id}" targets unknown framework "${fw}"`);
      if (!def.categories.some((c) => c.id === f.category)) {
        throw new Error(
          `Framework "${fw}" has no "${f.category}" category (needed by "${f.id}")`,
        );
      }
    }
    for (const ref of [...f.requires, ...f.conflicts]) {
      if (!ids.has(ref))
        throw new Error(
          `Feature "${f.id}" references unknown feature "${ref}"`,
        );
    }
    for (const dep of [...f.dependencies, ...f.devDependencies]) {
      if (!reg.catalog[dep])
        throw new Error(
          `Feature "${f.id}" needs "${dep}", which is not in catalog/package.json`,
        );
    }
  }
}
