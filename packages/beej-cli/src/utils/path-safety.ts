import path from "node:path";

const NAME_RE = /^[a-z0-9][a-z0-9._-]*$/;
const RESERVED = new Set(["node_modules", "favicon.ico"]);

export function validateProjectName(name: string): string | undefined {
  if (!name) return "Project name is required.";
  if (name.length > 214) return "Project name must be 214 characters or fewer.";
  if (!NAME_RE.test(name)) {
    return "Use only lowercase letters, numbers, '-', '_', '.' and start with a letter or number";
  }

  if (RESERVED.has(name)) return `${name} is a reserved name`;
  return undefined;
}

export function resolveTargetDir(cwd: string, name: string): string {
  const target = path.resolve(cwd, name);
  const rel = path.relative(cwd, target);

  const escapes =
    rel === "" ||
    rel === ".." ||
    rel.startsWith(`..${path.sep}`) ||
    path.isAbsolute(rel);

  if (escapes) {
    throw new Error(
      `Refusing to use "${name}": it resolves outside the current directory`,
    );
  }
  return target;
}
