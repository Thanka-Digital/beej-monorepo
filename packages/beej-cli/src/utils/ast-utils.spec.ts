import { beforeEach, describe, expect, it, vi } from "vitest";
import { vol } from "memfs";
import { addImportDeclaration, wrapJsxElement } from "./ast-utils.js";

vi.mock("node:fs", async () => {
  const { fs } = await import("memfs");
  return { default: fs, promises: fs.promises };
});

const FILE = "/app/src/App.tsx";

const SOURCE = `import "./App.css";

function App() {
  return (
    <>
      <h1>Hello World!</h1>
    </>
  );
}

export default App;
`;

const read = () => vol.readFileSync(FILE, "utf-8") as string;

beforeEach(() => {
  vol.reset();
  vol.fromJSON({ [FILE]: SOURCE });
});

describe("addImportDeclaration", () => {
  it("adds the import", async () => {
    await addImportDeclaration(FILE, "./provider/JotaiProvider", [
      "JotaiProvider",
    ]);
    expect(read()).toContain(
      'import { JotaiProvider } from "./provider/JotaiProvider"',
    );
  });

  it("does not add the same import twice", async () => {
    await addImportDeclaration(FILE, "./provider/JotaiProvider", [
      "JotaiProvider",
    ]);
    await addImportDeclaration(FILE, "./provider/JotaiProvider", [
      "JotaiProvider",
    ]);
    const importCount = (read().match(/^import /gm) ?? []).length;
    expect(importCount).toBe(2); // the original ./App.css import + one provider import
  });
});

describe("wrapJsxElement", () => {
  it("wraps the target element", async () => {
    await wrapJsxElement(FILE, "h1", "JotaiProvider");
    expect(read()).toMatch(
      /<JotaiProvider>[\s\S]*<h1>Hello World!<\/h1>[\s\S]*<\/JotaiProvider>/,
    );
  });

  it("does not wrap twice with the same wrapper", async () => {
    await wrapJsxElement(FILE, "h1", "JotaiProvider");
    await wrapJsxElement(FILE, "h1", "JotaiProvider");
    expect((read().match(/<JotaiProvider>/g) ?? []).length).toBe(1);
  });

  it("leaves the file unchanged when the target element is missing", async () => {
    await wrapJsxElement(FILE, "section", "JotaiProvider");
    expect(read()).not.toContain("JotaiProvider");
  });
});
