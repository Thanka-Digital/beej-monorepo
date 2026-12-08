import { expect, it } from "vitest";
import { loadRegistry } from "./load.js";

it("loads and validates every descriptor", () => {
  const reg = loadRegistry(); // throws a readable message on any invalid descriptor
  expect(
    reg.features.map((f) => `${f.category}/${f.id}`).sort(),
  ).toMatchSnapshot();
});
