// One-off: renames each feature's shared `files/` folder to `files.<suffix>` and points the
// given framework's entry at it. Usage:
//   node scripts/migrate-overlays.mjs packages/beej-templates react-vite react
import {
  existsSync,
  readdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";

const [root, frameworkId, suffix] = process.argv.slice(2);
if (!root || !frameworkId || !suffix) {
  console.error(
    "Usage: node migrate-overlays.mjs <templates-root> <frameworkId> <suffix>",
  );
  process.exit(1);
}

const subdirs = (p) =>
  existsSync(p)
    ? readdirSync(p, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => d.name)
    : [];

const target = `files.${suffix}`;
for (const category of subdirs(path.join(root, "features"))) {
  for (const name of subdirs(path.join(root, "features", category))) {
    const dir = path.join(root, "features", category, name);
    const file = path.join(dir, "feature.json");
    if (!existsSync(file)) continue;

    const feature = JSON.parse(readFileSync(file, "utf-8"));
    const entry = feature.frameworks?.[frameworkId];
    if (!entry) continue;

    if (existsSync(path.join(dir, "files"))) {
      if (existsSync(path.join(dir, target)))
        throw new Error(`${dir}: ${target} already exists`);
      renameSync(path.join(dir, "files"), path.join(dir, target));
      console.log(`renamed: ${category}/${name}/files -> ${target}`);
    }
    if (existsSync(path.join(dir, target)) && !entry.overlays) {
      entry.overlays = [target];
      writeFileSync(file, JSON.stringify(feature, null, 2) + "\n");
      console.log(`overlays set: ${category}/${name}`);
    }
  }
}
