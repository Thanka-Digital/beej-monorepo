import path from "node:path";
import { cp } from "node:fs/promises";
import { defineConfig } from "tsup";
import { fileURLToPath } from "node:url";

const templateSrc = fileURLToPath(
  new URL("../beej-templates", import.meta.url),
);

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm"],
  target: "node20",
  clean: true,
  minify: true,
  shims: true,
  async onSuccess() {
    for (const dir of ["frameworks", "features", "catalog"]) {
      await cp(
        path.join(templateSrc, dir),
        path.join("dist", "templates", dir),
        {
          recursive: true,
        },
      );
    }
  },
});
