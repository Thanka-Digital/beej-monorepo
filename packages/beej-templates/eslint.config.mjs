import tseslint from "typescript-eslint";

export default tseslint.config({
  files: ["**/*.{ts,tsx}"],
  extends: [tseslint.configs.base],
  rules: {
    // Auto-fixable: rewrites to `import type { X } from "..."`
    "@typescript-eslint/consistent-type-imports": "error",
  },
});
