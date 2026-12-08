import type { FeatureDef, Registry } from "./load.js";

export function resolveSelection(
  reg: Registry,
  frameworkId: string,
  featureIds: string[],
): FeatureDef[] {
  const fw = reg.frameworks.find((f) => f.id === frameworkId);
  if (!fw) throw new Error(`Unknown framework "${frameworkId}"`);

  const chosen = featureIds.map((id) => {
    const f = reg.features.find((x) => x.id === id);
    if (!f) throw new Error(`Unknown feature "${id}"`);
    return f;
  });

  const byCategory = new Map<string, string>();
  for (const f of chosen) {
    if (!f.frameworks.includes(fw.id))
      throw new Error(`"${f.id}" does not support ${fw.id}`);
    const prev = byCategory.get(f.category);
    if (prev)
      throw new Error(
        `Only one ${f.category} option is allowed (got "${prev}" and "${f.id}")`,
      );
    byCategory.set(f.category, f.id);
  }
  for (const cat of fw.categories) {
    if (cat.required && !byCategory.has(cat.id))
      throw new Error(`A ${cat.id} option is required`);
  }

  const picked = new Set(chosen.map((f) => f.id));
  for (const f of chosen) {
    for (const r of f.requires)
      if (!picked.has(r)) throw new Error(`"${f.id}" requires "${r}"`);
    for (const c of f.conflicts)
      if (picked.has(c)) throw new Error(`"${f.id}" conflicts with "${c}"`);
  }

  const order = new Map(fw.categories.map((c, i) => [c.id, i]));
  return [...chosen].sort(
    (a, b) => order.get(a.category)! - order.get(b.category)!,
  );
}
