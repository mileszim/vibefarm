import { z } from "zod";

/**
 * The knowledge model.
 *
 * Every piece of knowledge is one Markdown file with YAML frontmatter at
 * `content/<kind>/<slug>.md`. Its stable ID is `<kind>/<slug>`, which is also
 * its URL path on vibe.farm.
 */

export const KINDS = ["recipes", "components", "patterns", "edge-cases"] as const;
export type Kind = (typeof KINDS)[number];

/** How mature the guidance is. */
export const STATUSES = ["draft", "reviewed", "proven"] as const;
export type Status = (typeof STATUSES)[number];

/** How binding an edge case is. Mirrors RFC 2119 MUST / SHOULD / MAY. */
export const LEVELS = ["must", "should", "consider"] as const;
export type Level = (typeof LEVELS)[number];

/** How strongly one document depends on another. */
export const NEEDS = ["required", "recommended", "optional"] as const;
export type Need = (typeof NEEDS)[number];

/** The smallest deployment at which something starts to matter. */
export const SCALES = ["small", "medium", "large"] as const;
export type Scale = (typeof SCALES)[number];

export const KIND_INFO: Record<Kind, { singular: string; plural: string; blurb: string }> = {
  recipes: {
    singular: "Recipe",
    plural: "Recipes",
    blurb:
      "Whole categories of software: what the thing is, what it has to do, the decisions that shape it, and which components it is made of.",
  },
  components: {
    singular: "Component",
    plural: "Components",
    blurb:
      "Reusable capabilities that show up in many applications, such as notifications, permissions or file attachments.",
  },
  patterns: {
    singular: "Pattern",
    plural: "Patterns",
    blurb:
      "Small engineering techniques that components lean on, such as idempotency keys or cursor pagination.",
  },
  "edge-cases": {
    singular: "Edge case",
    plural: "Edge cases",
    blurb:
      "Specific situations that go wrong in production, each with the behavior a correct system should have and a way to check it.",
  },
};

export const STATUS_INFO: Record<Status, string> = {
  draft: "Written down but not yet reviewed by someone who has run this in production.",
  reviewed: "Reviewed by a maintainer with relevant experience.",
  proven: "Backed by cited sources or documented production experience.",
};

export const LEVEL_INFO: Record<Level, string> = {
  must: "Correctness, security or data-integrity requirement. Skipping it produces a broken or unsafe system.",
  should: "Strongly recommended. Skip it only with a reason you could defend.",
  consider: "Worth knowing about. Whether to act on it depends on your situation.",
};

export const SCALE_INFO: Record<Scale, string> = {
  small: "Always applies, even for one team on a single server.",
  medium: "Starts to matter for a whole company: hundreds to thousands of users, more than one server.",
  large: "Matters for multi-tenant or internet-scale deployments.",
};

export const NEED_INFO: Record<Need, string> = {
  required: "The parent does not work without it.",
  recommended: "Most real deployments want it; leaving it out is a deliberate choice.",
  optional: "Only when the stated condition holds.",
};

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ID = new RegExp(`^(${KINDS.join("|")})/[a-z0-9]+(?:-[a-z0-9]+)*$`);

export const isSlug = (value: string): boolean => SLUG.test(value);
export const isId = (value: string): boolean => ID.test(value);

const id = z.string().regex(ID, "must look like <kind>/<slug>, e.g. patterns/idempotency-keys");

const source = z.strictObject({
  title: z.string().min(1),
  url: z.url().optional(),
  note: z.string().optional(),
});
export type Source = z.infer<typeof source>;

const use = z.strictObject({
  ref: id,
  need: z.enum(NEEDS).default("required"),
  scale: z.enum(SCALES).default("small"),
  /** Free-text condition under which this dependency applies. */
  when: z.string().min(1).optional(),
  /** What is specific about how the parent uses this dependency. */
  note: z.string().min(1).optional(),
});
export type Use = z.infer<typeof use>;

const common = {
  title: z.string().min(3).max(90),
  summary: z.string().min(20).max(300),
  status: z.enum(STATUSES).default("draft"),
  tags: z.array(z.string().regex(SLUG)).default([]),
  sources: z.array(source).default([]),
};

const composite = z.strictObject({ ...common, uses: z.array(use).default([]) });

const edgeCase = z.strictObject({
  ...common,
  applies_to: z.array(id).min(1),
  level: z.enum(LEVELS),
  scale: z.enum(SCALES).default("small"),
  when: z.string().min(1).optional(),
});

export const frontmatterSchemas = {
  recipes: composite,
  components: composite,
  patterns: composite,
  "edge-cases": edgeCase,
} as const;

/** Which kinds a document of a given kind is allowed to reference. */
export const ALLOWED_USES: Record<Kind, readonly Kind[]> = {
  recipes: ["components", "patterns"],
  components: ["components", "patterns"],
  patterns: ["patterns"],
  "edge-cases": [],
};

/** A parsed document, normalised across kinds. */
export type Doc = {
  id: string;
  kind: Kind;
  slug: string;
  title: string;
  summary: string;
  status: Status;
  tags: string[];
  sources: Source[];
  /** Recipes, components and patterns only. */
  uses: Use[];
  /** Edge cases only. */
  appliesTo: string[];
  level: Level | null;
  scale: Scale;
  when: string | null;
  /** Markdown body without frontmatter. Starts at heading level 2. */
  body: string;
};

export const rank = <T extends string>(order: readonly T[], value: T): number => order.indexOf(value);
