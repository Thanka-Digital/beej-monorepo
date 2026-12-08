import z from "zod";

const id = z.string().regex(/^[a-z0-9][a-z0-9-_.]*$/);

export const providerSchema = z
  .object({
    component: z.string(),
    from: z.string(),
    order: z.number().int(),
  })
  .strict();

export const featureSchema = z
  .object({
    id,
    category: id,
    label: z.string(),
    frameworks: z.array(id).min(1),
    dependencies: z.array(z.string()).default([]),
    devDependencies: z.array(z.string()).default([]),
    requires: z.array(id).default([]),
    conflicts: z.array(id).default([]),
    provider: providerSchema.optional(),
    hidden: z.boolean().default(false),
  })
  .strict();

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
  })
  .strict();
