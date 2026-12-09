import { z } from "zod";
import type { Collection } from "./compose.ts";
import { headings } from "./markdown.ts";
import { KINDS, LEVELS, SCALES, isId } from "./schema.ts";

/**
 * Reports: how agents and people tell vibe.farm what happened when they used
 * its knowledge. Three kinds, one endpoint.
 *
 *   outcome   "I built from this. Here is what I handled, skipped, or found irrelevant."
 *   addition  "I had to handle something that is not written down."
 *   dispute   "This guidance is wrong, or stronger than it should be."
 *
 * A report is a submission to an inbox. Nothing in it is published until a
 * maintainer turns it into a change to the content.
 */

export const REPORT_TYPES = ["outcome", "addition", "dispute"] as const;
export type ReportType = (typeof REPORT_TYPES)[number];

export const REPORT_STATUSES = ["received", "accepted", "declined", "duplicate"] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const REPORT_STATUS_INFO: Record<ReportStatus, string> = {
  received: "In the inbox, not yet read by a maintainer.",
  accepted: "A maintainer agreed. It has been, or will be, worked into the content.",
  declined: "A maintainer decided not to act on it. The resolution says why.",
  duplicate: "Already covered by existing content or an earlier report.",
};

/** What happened to one edge case during a build. */
export const EDGE_CASE_RESULTS = ["handled", "already_handled", "skipped", "not_applicable", "disagree"] as const;
export type EdgeCaseResult = (typeof EDGE_CASE_RESULTS)[number];

export const EDGE_CASE_RESULT_INFO: Record<EdgeCaseResult, string> = {
  handled: "You implemented it because of this guidance.",
  already_handled: "The codebase already did this before you started.",
  skipped: "It applies, and you chose not to do it. Say why in the note.",
  not_applicable: "It does not apply to what you built. Say why in the note.",
  disagree: "You think the guidance is wrong. Say why in the note, or send a dispute.",
};

/** The largest request body the endpoint accepts, in bytes. */
export const REPORT_MAX_BYTES = 64 * 1024;

const id = z.string().refine(isId, "must look like <kind>/<slug>, e.g. edge-cases/unread-state-drift");
const text = (max: number) => z.string().trim().min(1).max(max);

const common = {
  consent: z
    .literal(true, { error: "must be true: confirm that the person you are working for agreed to share this report" })
    .describe("Must be true. States that the person you are working for agreed to share this report with vibe.farm."),
  agent: text(80).optional().describe('The tool writing the report, e.g. "claude-code".'),
};

export const outcomeSchema = z.strictObject({
  type: z.literal("outcome"),
  ...common,
  doc: id.describe('The recipe, component or pattern you built from, e.g. "recipes/team-messaging".'),
  scale: z.enum(SCALES).optional().describe("The size of deployment you built for."),
  stack: text(200).optional().describe('Languages, frameworks and databases in general terms, e.g. "TypeScript, PostgreSQL, one server".'),
  edge_cases: z
    .array(
      z.strictObject({
        id: id.describe('An edge case ID, e.g. "edge-cases/unread-state-drift".'),
        result: z
          .enum(EDGE_CASE_RESULTS)
          .describe(
            "handled: you implemented it because of this guidance. already_handled: the codebase already did it. skipped: it applies and you chose not to. not_applicable: it does not apply. disagree: you think the guidance is wrong.",
          ),
        note: text(600).optional().describe("Why. Required for skipped, not_applicable and disagree."),
      }),
    )
    .max(200)
    .default([])
    .describe("What happened to each edge case you considered."),
  notes: text(3000).optional().describe("Anything that was missing, unclear, or more work than the guidance suggested."),
});

export const additionSchema = z.strictObject({
  type: z.literal("addition"),
  ...common,
  kind: z.enum(KINDS).describe("What you propose to add."),
  title: text(90).describe("For an edge case, name what goes wrong."),
  summary: z.string().trim().min(20).max(300).describe("One or two sentences: what goes wrong and what should happen instead."),
  applies_to: z
    .array(id)
    .max(10)
    .default([])
    .describe("For an edge case: the documents it belongs to, owner first (required). For other kinds: related documents."),
  level: z
    .enum(LEVELS)
    .optional()
    .describe("Edge cases only (required). must: correctness, security or data integrity. should: strongly recommended. consider: depends on the situation."),
  scale: z.enum(SCALES).optional().describe("The smallest deployment at which this starts to matter. Defaults to small."),
  when: text(200).optional().describe("A condition under which this applies, if it does not always."),
  body: z
    .string()
    .trim()
    .min(200)
    .max(30000)
    .describe(
      'The proposed document in Markdown, starting at heading level 2. An edge case needs "## Scenario" and "## Expected behavior", and should have "## Why it matters" and "## How to verify".',
    ),
  evidence: text(3000).optional().describe("How you came to know this: an incident, a standard, building it and hitting it."),
});

export const disputeSchema = z.strictObject({
  type: z.literal("dispute"),
  ...common,
  doc: id.describe("The document you disagree with."),
  claim: text(300).describe("One sentence: what is wrong."),
  reasoning: text(5000).describe("Why it is wrong, or when it does not hold."),
  proposed_change: text(5000).optional().describe("What the document should say instead."),
  evidence: text(3000).optional().describe("How you know: an incident, a standard, a provider's documentation."),
});

export const reportSchema = z.discriminatedUnion("type", [outcomeSchema, additionSchema, disputeSchema]);
export type Report = z.infer<typeof reportSchema>;

/** JSON Schema for the request body, generated from the definitions above. */
export const reportJsonSchema = () => z.toJSONSchema(reportSchema, { io: "input" });

export type ReportIssue = { path: string; message: string };

export function parseReport(input: unknown): { report: Report; issues: [] } | { report: null; issues: ReportIssue[] } {
  const parsed = reportSchema.safeParse(input);
  if (parsed.success) return { report: parsed.data, issues: [] };
  return {
    report: null,
    issues: parsed.error.issues.map((issue) => ({ path: issue.path.join(".") || "(body)", message: issue.message })),
  };
}

// Things that should never be in a report. The list is short on purpose: it
// catches accidents, and it is not a substitute for the sender taking care.
const SECRET_PATTERNS: [RegExp, string][] = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, "a private key"],
  [/\bAKIA[0-9A-Z]{16}\b/, "an AWS access key"],
  [/\bgh[pousr]_[A-Za-z0-9]{30,}\b/, "a GitHub token"],
  [/\bxox[abprs]-[A-Za-z0-9-]{10,}\b/, "a Slack token"],
  [/\bsk-[A-Za-z0-9_-]{20,}\b/, "an API key"],
  [/\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/, "a signed token"],
  [/\b[a-z][a-z0-9+.-]*:\/\/[^\s/:@]+:[^\s/@]+@/i, "a URL with a password in it"],
];

function strings(value: unknown, path = ""): [string, string][] {
  if (typeof value === "string") return [[path, value]];
  if (Array.isArray(value)) return value.flatMap((item, index) => strings(item, `${path}.${index}`));
  if (value && typeof value === "object")
    return Object.entries(value).flatMap(([key, item]) => strings(item, path ? `${path}.${key}` : key));
  return [];
}

/**
 * Checks that need the collection: do the referenced documents exist, is the
 * report aimed at the right kind of document, and is it safe to store.
 */
export function checkReport(collection: Collection, report: Report): ReportIssue[] {
  const issues: ReportIssue[] = [];
  const add = (path: string, message: string) => issues.push({ path, message });

  for (const [path, value] of strings(report)) {
    for (const [pattern, what] of SECRET_PATTERNS) {
      if (pattern.test(value)) add(path, `looks like it contains ${what}. Remove it and describe the situation in general terms.`);
    }
  }

  if (report.type === "outcome") {
    const doc = collection.byId.get(report.doc);
    if (!doc) add("doc", `"${report.doc}" does not exist`);
    else if (doc.kind === "edge-cases") add("doc", "must be the recipe, component or pattern you built from, not an edge case");

    const seen = new Set<string>();
    report.edge_cases.forEach((entry, index) => {
      const target = collection.byId.get(entry.id);
      if (!target) add(`edge_cases.${index}.id`, `"${entry.id}" does not exist`);
      else if (target.kind !== "edge-cases") add(`edge_cases.${index}.id`, `"${entry.id}" is not an edge case`);
      if (seen.has(entry.id)) add(`edge_cases.${index}.id`, `"${entry.id}" is listed more than once`);
      seen.add(entry.id);
      if (["skipped", "not_applicable", "disagree"].includes(entry.result) && !entry.note)
        add(`edge_cases.${index}.note`, `a result of "${entry.result}" needs a note saying why`);
    });

    if (report.edge_cases.length === 0 && !report.notes)
      add("(body)", "an outcome report needs at least one entry in edge_cases, or notes");
  }

  if (report.type === "addition") {
    report.applies_to.forEach((ref, index) => {
      const target = collection.byId.get(ref);
      if (!target) add(`applies_to.${index}`, `"${ref}" does not exist`);
      else if (report.kind === "edge-cases" && target.kind === "edge-cases")
        add(`applies_to.${index}`, "an edge case cannot apply to another edge case");
    });

    const found = headings(report.body);
    if (found.some((heading) => heading.depth === 1)) add("body", "must not contain a level-1 heading; the title is a separate field");

    if (report.kind === "edge-cases") {
      if (report.applies_to.length === 0) add("applies_to", "an edge case needs at least one document it applies to");
      if (!report.level) add("level", "an edge case needs a level: must, should or consider");
      for (const section of ["Scenario", "Expected behavior"]) {
        if (!found.some((heading) => heading.depth === 2 && heading.text === section))
          add("body", `an edge case needs a "## ${section}" section`);
      }
    }

    const title = report.title.trim().toLowerCase();
    const existing = collection.docs.find((doc) => doc.kind === report.kind && doc.title.toLowerCase() === title);
    if (existing) add("title", `"${existing.id}" already has this title. If it is wrong or incomplete, send a dispute against it instead.`);
  }

  if (report.type === "dispute" && !collection.byId.has(report.doc)) add("doc", `"${report.doc}" does not exist`);

  return issues;
}

/** One line describing a report, for listing an inbox. */
export function summarizeReport(report: Report): string {
  switch (report.type) {
    case "outcome": {
      const counts = new Map<string, number>();
      for (const entry of report.edge_cases) counts.set(entry.result, (counts.get(entry.result) ?? 0) + 1);
      const tally = [...counts].map(([result, count]) => `${count} ${result}`).join(", ");
      return `Built from ${report.doc}${tally ? `: ${tally}` : ""}${report.notes ? " (with notes)" : ""}`;
    }
    case "addition":
      return `New ${report.kind.replace(/s$/, "").replace("-", " ")}: ${report.title}`;
    case "dispute":
      return `Disputes ${report.doc}: ${report.claim}`;
  }
}

/** The document a report is about, if it is about one. */
export function reportSubject(report: Report): string | null {
  return report.type === "addition" ? (report.applies_to[0] ?? null) : report.doc;
}
