import { promises as fs } from "node:fs";
import { resolveTargetDir } from "../utils/path-safety.js";
import type {
  Contribution,
  SlotDef,
  WrapItem,
  WrapSlotDef,
} from "../registry/schema.js";

export interface ApplySlotsOptions {
  targetDir: string;
  slots: Record<string, SlotDef>;
  contributions: Map<string, Contribution[]>;
}

export async function applySlots({
  targetDir,
  slots,
  contributions,
}: ApplySlotsOptions): Promise<void> {
  const byFile = new Map<string, string[]>();
  for (const [name, slot] of Object.entries(slots)) {
    byFile.set(slot.file, [...(byFile.get(slot.file) ?? []), name]);
  }

  for (const [file, names] of byFile) {
    const abs = resolveTargetDir(targetDir, file);
    let content: string;

    try {
      content = await fs.readFile(abs, "utf-8");
    } catch {
      throw new Error(
        `Slot file "${file}" does not exists in the generated project`,
      );
    }

    for (const name of names) {
      content = fillSlot(
        content,
        file,
        name,
        slots[name]!,
        contributions.get(name) ?? [],
      );
    }

    const leftover = content.match(/@beej:[\w-]+/);
    if (leftover) {
      throw new Error(
        `${file}: unresolved marker "${leftover[0]}" (is the slot declared in framework.json?)`,
      );
    }
    await fs.writeFile(abs, content, "utf-8");
  }
}

function fillSlot(
  content: string,
  file: string,
  name: string,
  slot: SlotDef,
  items: Contribution[],
): string {
  const eol = content.includes("\r\n") ? "\r\n" : "\n";
  const lines = content.split(eol);

  const hits = lines.flatMap((line, i) =>
    line.trim() === slot.marker.trim() ? [i] : [],
  );
  if (hits.length !== 1) {
    throw new Error(
      `${file}: slot "${name}" needs exactly one marker line "${slot.marker}", found ${hits.length}`,
    );
  }
  const at = hits[0];
  const indent = lines[at]!.match(/^\s*/)![0];

  const rendered =
    slot.kind === "lines"
      ? renderLines(items.length > 0 ? items : (slot.fallback ?? []), name)
      : renderWrap(slot, items, name);
  lines.splice(at, 1, ...rendered.map((line) => (line ? indent + line : line)));
  return lines.join(eol);
}

function renderLines(items: Contribution[], slotName: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    if (typeof item !== "string") {
      throw new Error(
        `Slot "${slotName}" is a "lines" slot and only accepts strings`,
      );
    }
    if (seen.has(item)) continue;
    seen.add(item);
    out.push(...item.split(/\r?\n/));
  }
  return out;
}

function renderWrap(
  slot: WrapSlotDef,
  items: Contribution[],
  slotName: string,
): string[] {
  const wraps: WrapItem[] = items.map((item) => {
    if (typeof item === "string") {
      throw new Error(
        `Slot "${slotName}" is a "wrap" slot and only accepts objects`,
      );
    }
    return item;
  });

  const seen = new Set<string>();
  for (const w of wraps) {
    if (seen.has(w.component)) {
      throw new Error(
        `Slot "${slotName}": "${w.component}" is contributed twice`,
      );
    }
    seen.add(w.component);
  }

  if (wraps.length === 0) return [slot.bare ?? slot.child];

  const sorted = [...wraps].sort((a, b) => a.order - b.order); // stable: ties keep feature order
  const fill = (template: string, w: WrapItem) =>
    template
      .replace(/\{component\}/g, w.component)
      .replace(/\{props\}/g, w.props ? ` ${w.props}` : "");
  const pad = (depth: number) => "  ".repeat(depth);

  const out: string[] = [];
  sorted.forEach((w, depth) => out.push(pad(depth) + fill(slot.open, w)));
  out.push(pad(sorted.length) + slot.child);
  [...sorted]
    .reverse()
    .forEach((w, i) =>
      out.push(pad(sorted.length - 1 - i) + fill(slot.close, w)),
    );
  return out;
}
