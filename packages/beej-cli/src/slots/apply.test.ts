import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Contribution, SlotDef } from "../registry/schema.js";
import { applySlots } from "./apply.js";

const slots: Record<string, SlotDef> = {
  imports: { kind: "lines", file: "src/main.ts", marker: "// @beej:imports" },
  plugins: { kind: "lines", file: "src/main.ts", marker: "// @beej:plugins" },
  providers: {
    kind: "wrap",
    file: "src/AppProviders.tsx",
    marker: "// @beej:providers",
    child: "{children}",
    bare: "<>{children}</>",
    open: "<{component}{props}>",
    close: "</{component}>",
  },
};

const MAIN = `import { createApp } from "vue";
// @beej:imports

const app = createApp(App);
// @beej:plugins
app.mount("#app");
`;

const PROVIDERS = `export function AppProviders({ children }: PropsWithChildren) {
  return (
    // @beej:providers
  );
}
`;

let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "beej-slots-"));
  await mkdir(path.join(dir, "src"), { recursive: true });
  await writeFile(path.join(dir, "src/main.ts"), MAIN);
  await writeFile(path.join(dir, "src/AppProviders.tsx"), PROVIDERS);
});

afterEach(() => rm(dir, { recursive: true, force: true }));

const read = (file: string) => readFile(path.join(dir, file), "utf-8");
const run = (
  c: Record<string, Contribution[]>,
  s: Record<string, SlotDef> = slots,
) =>
  applySlots({
    targetDir: dir,
    slots: s,
    contributions: new Map(Object.entries(c)),
  });

describe("lines slots", () => {
  it("inserts lines at the marker, de-duplicated, and removes the marker", async () => {
    await run({
      imports: [
        'import { createPinia } from "pinia";',
        'import { createPinia } from "pinia";',
      ],
      plugins: ["app.use(createPinia());"],
    });
    expect(await read("src/main.ts")).toBe(`import { createApp } from "vue";
import { createPinia } from "pinia";

const app = createApp(App);
app.use(createPinia());
app.mount("#app");
`);
  });

  it("removes markers that have no contributions", async () => {
    await run({});
    expect(await read("src/main.ts")).toBe(`import { createApp } from "vue";

const app = createApp(App);
app.mount("#app");
`);
  });

  it("keeps the marker's indentation and supports multi-line items", async () => {
    await writeFile(
      path.join(dir, "src/main.ts"),
      `export default {\n  modules: [\n    // @beej:imports\n  ],\n};\n`,
    );
    await run(
      { imports: ["'@pinia/nuxt',", "['@nuxtjs/x', {\n  a: 1,\n}],"] },
      { imports: slots.imports! },
    );
    expect(await read("src/main.ts")).toBe(
      `export default {\n  modules: [\n    '@pinia/nuxt',\n    ['@nuxtjs/x', {\n      a: 1,\n    }],\n  ],\n};\n`,
    );
  });

  it("preserves CRLF line endings", async () => {
    await writeFile(
      path.join(dir, "src/main.ts"),
      "a\r\n// @beej:imports\r\nb\r\n",
    );
    await run({ imports: ["x"] }, { imports: slots.imports! });
    expect(await read("src/main.ts")).toBe("a\r\nx\r\nb\r\n");
  });
});

describe("wrap slots", () => {
  it("nests wrappers outermost-first by order with the child innermost", async () => {
    await run({
      providers: [
        { component: "CProvider", order: 20 },
        { component: "JotaiProvider", order: 10, props: "store={store}" },
      ],
    });
    expect(await read("src/AppProviders.tsx"))
      .toBe(`export function AppProviders({ children }: PropsWithChildren) {
  return (
    <JotaiProvider store={store}>
      <CProvider>
        {children}
      </CProvider>
    </JotaiProvider>
  );
}
`);
  });

  it("renders the bare form when nothing wraps the child", async () => {
    await run({});
    expect(await read("src/AppProviders.tsx")).toContain(
      "    <>{children}</>\n  );",
    );
  });

  it("falls back to the child when no bare form is declared", async () => {
    await writeFile(
      path.join(dir, "src/AppProviders.tsx"),
      "<!-- @beej:providers -->\n",
    );
    await run(
      {},
      {
        providers: {
          kind: "wrap",
          file: "src/AppProviders.tsx",
          marker: "<!-- @beej:providers -->",
          child: "{@render children()}",
          open: "<{component}{props}>",
          close: "</{component}>",
        },
      },
    );
    expect(await read("src/AppProviders.tsx")).toBe("{@render children()}\n");
  });

  it("supports other syntaxes through open/close templates", async () => {
    await writeFile(
      path.join(dir, "src/AppProviders.tsx"),
      "<!-- @beej:providers -->\n",
    );
    await run(
      { providers: [{ component: "Theme", order: 1 }] },
      {
        providers: {
          kind: "wrap",
          file: "src/AppProviders.tsx",
          marker: "<!-- @beej:providers -->",
          child: "{@render children()}",
          open: "<{component}{props}>",
          close: "</{component}>",
        },
      },
    );
    expect(await read("src/AppProviders.tsx")).toBe(
      "<Theme>\n  {@render children()}\n</Theme>\n",
    );
  });

  it("rejects a component contributed twice", async () => {
    await expect(
      run({
        providers: [
          { component: "A", order: 1 },
          { component: "A", order: 2 },
        ],
      }),
    ).rejects.toThrow(/contributed twice/);
  });

  it("rejects strings in a wrap slot", async () => {
    await expect(run({ providers: ["<A>"] })).rejects.toThrow(
      /only accepts objects/,
    );
  });
});

describe("safety checks", () => {
  it("fails when the marker line is missing", async () => {
    await writeFile(path.join(dir, "src/main.ts"), "const a = 1;\n");
    await expect(run({})).rejects.toThrow(/exactly one marker line/);
  });

  it("fails when the marker appears twice", async () => {
    await writeFile(
      path.join(dir, "src/main.ts"),
      "// @beej:imports\n// @beej:imports\n// @beej:plugins\n",
    );
    await expect(run({})).rejects.toThrow(/exactly one marker line/);
  });

  it("fails on markers no slot declares", async () => {
    await writeFile(path.join(dir, "src/main.ts"), `${MAIN}// @beej:other\n`);
    await expect(run({})).rejects.toThrow(/unresolved marker "@beej:other"/);
  });

  it("fails when a slot file is missing", async () => {
    await rm(path.join(dir, "src/AppProviders.tsx"));
    await expect(run({})).rejects.toThrow(/does not exist/);
  });

  it("refuses slot files outside the project", async () => {
    await expect(
      run(
        {},
        { x: { kind: "lines", file: "../outside.ts", marker: "// @beej:x" } },
      ),
    ).rejects.toThrow(/outside/);
  });
});
