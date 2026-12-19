import type { Registry } from "./load.js";
import { resolveSelection } from "./resolve.js";

/**
 * Every valid feature selection for a framework: one option per category (or none for
 * optional categories), minus combinations that break requires/conflicts rules.
 * Used by the snapshot test and the smoke-test matrix, so new frameworks and features are
 * covered automatically.
 */
export function enumerateCombos(
  reg: Registry,
  frameworkId: string,
): string[][] {
  const fw = reg.frameworks.find((f) => f.id === frameworkId);
  if (!fw) throw new Error(`Unknown framework "${frameworkId}"`);

  let combos: string[][] = [[]];
  for (const category of fw.categories) {
    const options = reg.features
      .filter(
        (f) =>
          f.category === category.id &&
          frameworkId in f.frameworks &&
          !f.hidden,
      )
      .map((f) => f.id);
    const choices: (string | null)[] = category.required
      ? options
      : [null, ...options];
    combos = combos.flatMap((combo) =>
      choices.map((choice) => (choice === null ? combo : [...combo, choice])),
    );
  }

  return combos.filter((features) => {
    try {
      resolveSelection(reg, frameworkId, features);
      return true;
    } catch {
      return false;
    }
  });
}
