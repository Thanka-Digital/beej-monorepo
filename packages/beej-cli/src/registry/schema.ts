import { z } from "zod";

const id = z.string().regex(/^[a-z0-9][a-z0-9-]*$/);
const slotName = z.string().regex(/^[a-zA-Z][a-zA-Z0-9]*$/);

const relPath = z
  .string()
  .min(1)
  .refine(
    (p) => !p.startsWith("/") && !p.split(/[\\/]/).includes(".."),
    "must be a relative path inside the project",
  );

// Every marker must contain "@beej:" so leftovers can always be detected.
const marker = z
  .string()
  .min(1)
  .refine((m) => m.includes("@beej:"), 'must contain "@beej:"');

// ---- Slots (declared by a framework) -----------------------------------

export const slotSchema = z.discriminatedUnion("kind", [
  // Ordered, de-duplicated lines inserted at the marker (imports, plugins, modules, css...)
  z.object({ kind: z.literal("lines"), file: relPath, marker }).strict(),
  // Nested wrappers around a child (React/Next providers, Svelte layouts...)
  z
    .object({
      kind: z.literal("wrap"),
      file: relPath,
      marker,
      child: z.string().min(1),
      /** Used instead of `child` when nothing wraps it (e.g. React needs "<>{children}</>") */
      bare: z.string().min(1).optional(),
      open: z.string().default("<{component}{props}>"),
      close: z.string().default("</{component}>"),
    })
    .strict(),
]);
export type SlotDef = z.infer<typeof slotSchema>;
export type WrapSlotDef = Extract<SlotDef, { kind: "wrap" }>;

// ---- Contributions (made by a feature) ---------------------------------

export const wrapItemSchema = z
  .object({
    component: z.string().min(1),
    /** Lower wraps outside. Convention: state 10, ui 20, api 30. */
    order: z.number().int().default(50),
    /** Raw props text appended to the opening tag, e.g. "store={store}" */
    props: z.string().optional(),
  })
  .strict();
export type WrapItem = z.infer<typeof wrapItemSchema>;

export const contributionSchema = z.union([z.string().min(1), wrapItemSchema]);
export type Contribution = z.infer<typeof contributionSchema>;

// ---- Framework ----------------------------------------------------------

export const frameworkSchema = z
  .object({
    id,
    label: z.string(),
    status: z.enum(["stable", "coming-soon"]),
    categories: z
      .array(
        z
          .object({
            id,
            prompt: z.string(),
            required: z.boolean().default(true),
            noneLabel: z.string().optional(),
          })
          .strict(),
      )
      .min(1),
    slots: z.record(slotName, slotSchema).default({}),
  })
  .strict();

// ---- Feature ------------------------------------------------------------

export const frameworkEntrySchema = z
  .object({
    dependencies: z.array(z.string()).default([]),
    devDependencies: z.array(z.string()).default([]),
    /** slot name -> what this feature adds to that slot */
    contributes: z.record(slotName, z.array(contributionSchema)).default({}),
  })
  .strict();
export type FrameworkEntry = z.infer<typeof frameworkEntrySchema>;

export const featureSchema = z
  .object({
    id,
    category: id,
    label: z.string(),
    /** One entry per framework the feature supports */
    frameworks: z
      .record(id, frameworkEntrySchema)
      .refine(
        (o) => Object.keys(o).length > 0,
        "must support at least one framework",
      ),
    requires: z.array(id).default([]),
    conflicts: z.array(id).default([]),
    hidden: z.boolean().default(false),
  })
  .strict();
