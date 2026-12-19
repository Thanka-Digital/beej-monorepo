import { promises as fs } from "node:fs";
import type { NameReplacement } from "../registry/schema.js";
import { resolveTargetDir } from "../utils/path-safety.js";

/**
 * Replaces the starter's built-in name (page title, metadata...) with the project name.
 * Fails loudly if the text is not found, so a base template that drifts is noticed.
 */
export async function applyNameReplacements(
  targetDir: string,
  replacements: NameReplacement[],
  projectName: string,
): Promise<void> {
  for (const r of replacements) {
    const abs = resolveTargetDir(targetDir, r.file);
    let content: string;
    try {
      content = await fs.readFile(abs, "utf-8");
    } catch {
      throw new Error(
        `Name replacement: "${r.file}" does not exist in the generated project`,
      );
    }
    if (!content.includes(r.find)) {
      throw new Error(`Name replacement: "${r.find}" not found in ${r.file}`);
    }
    // projectName is validated to [a-z0-9._-]; a function avoids "$&"-style replacement patterns
    const value = r.with.replace(/\{name\}/g, projectName);
    await fs.writeFile(
      abs,
      content.replace(r.find, () => value),
      "utf-8",
    );
  }
}
