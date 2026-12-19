import { execFileSync } from "node:child_process";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { scaffold } from "../src/scaffold.js";

const [framework, featureList = ""] = process.argv.slice(2);
const features = featureList.split(",").filter(Boolean);
const dir = await mkdtemp(path.join(tmpdir(), "beej-smoke-"));
const targetDir = path.join(dir, "app");

await scaffold({
  projectName: "smoke-app",
  targetDir,
  framework: framework!,
  features,
});

const run = (args: string[]) =>
  execFileSync("pnpm", args, { cwd: targetDir, stdio: "inherit" });
run(["install"]);
run(["build"]); // runs tsc -b && vite build
console.log(`OK: ${features.join(", ")}`);
