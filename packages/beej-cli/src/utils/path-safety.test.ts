import { describe, expect, it } from "vitest";
import path from "node:path";
import { resolveTargetDir, validateProjectName } from "./path-safety.js";

describe("validateProjectName", () => {
  it.each(["beej-app", "my_app", "app.v2", "a1"])("accepts %s", (name) => {
    expect(validateProjectName(name)).toBeUndefined();
  });

  it.each([
    "",
    ".",
    "..",
    "../outside",
    "a/../..",
    "a/b",
    "/etc",
    "~",
    "C:\\Windows",
    "My-App",
    "has space",
    "-leading-dash",
    ".hidden",
    "node_modules",
    "a".repeat(215),
  ])("rejects %j", (name) => {
    expect(validateProjectName(name)).toBeTypeOf("string");
  });
});

describe("resolveTargetDir", () => {
  const cwd = path.resolve("/tmp/work");

  it("returns a child of cwd", () => {
    expect(resolveTargetDir(cwd, "beej-app")).toBe(path.join(cwd, "beej-app"));
  });

  it.each([".", "..", "../x", "a/../..", path.resolve("/etc")])(
    "throws for %j",
    (name) => {
      expect(() => resolveTargetDir(cwd, name)).toThrow();
    },
  );
});
