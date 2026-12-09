import { z } from "zod";
import type { Collection } from "./compose.ts";
import { headings } from "./markdown.ts";
import { ALLOWED_USES, KINDS, KIND_INFO, LEVELS, NEEDS, SCALES, isId, type Kind } from "./schema.ts";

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
 *
 * Something new is usually learned in parts: a component, then the edge cases
 * of that component, then the recipe built from it. So wherever a report names
 * a recipe, component or pattern, it may instead name an earlier addition that
 * proposes one, by its report ID: in an addition's `applies_to` and `uses`, and
 * in an outcome's `doc`. Drafting resolves those IDs to the documents the
 * proposals became, which is why a proposal is drafted before anything that
 * names it.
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

/** `rpt_` plus 24 random characters. Unguessable, so a report's ID doubles as the private link to its status. */
const REPORT_ID = /^rpt_[a-z0-9]{24}$/;
export const isReportId = (value: string): boolean => REPORT_ID.test(value);

const id = z.string().refine(isId, "must look like <kind>/<slug>, e.g. edge-cases/unread-state-drift");
/** A document, or an earlier addition that proposes one and has not been published yet. */
const ref = z
  .string()
  .refine(
    (value) => isId(value) || isReportId(value),
    'must be a document ID such as "components/notifications", or the "rpt_…" ID of an addition you sent earlier',
  );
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
  doc: ref.describe(
    'The recipe, component or pattern you built from, e.g. "recipes/team-messaging". If what you built is not here yet, the "rpt_…" ID of the addition in which you proposed it.',
  ),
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
    .array(ref)
    .max(10)
    .default([])
    .describe(
      'For an edge case: the documents it belongs to, owner first (required). For other kinds: related documents. An entry may be the "rpt_…" ID of an addition you sent earlier that is not published yet, such as the new component this edge case belongs to.',
    ),
  uses: z
    .array(
      z.strictObject({
        ref: ref.describe('A component or pattern, or the "rpt_…" ID of an addition you sent earlier that proposes one.'),
        need: z
          .enum(NEEDS)
          .describe("required: it does not work without it. recommended: most real deployments want it. optional: only when `when` holds."),
        scale: z.enum(SCALES).optional().describe("The smallest deployment at which this dependency starts to matter. Defaults to small."),
        when: text(200).optional().describe("The condition under which it is needed, for an optional dependency."),
        note: text(600).optional().describe("What is particular about how this document uses it."),
      }),
    )
    .max(30)
    .default([])
    .describe(
      "Recipes, components and patterns only: what it is built from, as in the `uses` list of existing documents. A recipe uses components and patterns, a component uses components and patterns, a pattern uses patterns.",
    ),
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

export type Addition = Extract<Report, { type: "addition" }>;

/**
 * An earlier report that another report names by its ID: as much of it as the
 * checks, the reviewer and drafting need.
 */
export type ReferencedReport = {
  id: string;
  type: ReportType;
  status: ReportStatus;
  /** Additions only: what it proposes. */
  kind: Kind | null;
  title: string | null;
  summary: string | null;
  /** The document the addition became, recorded when it was drafted. */
  resultDocId: string | null;
};

/** Earlier reports by ID. Whoever checks a report loads the ones that `reportRefs` lists. */
export type ReferencedReports = ReadonlyMap<string, ReferencedReport>;

/** Every report ID a report names in place of a document, each once, in order of appearance. */
export function reportRefs(report: Report): string[] {
  const values =
    report.type === "outcome" ? [report.doc] : report.type === "addition" ? [...report.applies_to, ...report.uses.map((use) => use.ref)] : [];
  return [...new Set(values.filter(isReportId))];
}

/** An addition with every report ID it names replaced by the document that report became. IDs not in `documents` are left as they are. */
export function resolveReportRefs(report: Addition, documents: ReadonlyMap<string, string>): Addition {
  const swap = (value: string) => documents.get(value) ?? value;
  return { ...report, applies_to: report.applies_to.map(swap), uses: report.uses.map((use) => ({ ...use, ref: swap(use.ref) })) };
}

/** "a component", "an edge case". */
const aKind = (kind: Kind) => {
  const word = KIND_INFO[kind].singular.toLowerCase();
  return `${/^[aeiou]/.test(word) ? "an" : "a"} ${word}`;
};

/**
 * Checks that need the collection: do the referenced documents exist, is the
 * report aimed at the right kind of document, and is it safe to store.
 *
 * `referenced` holds the earlier reports this one names by ID (see
 * `reportRefs`). A name that is missing from it does not exist.
 */
export function checkReport(collection: Collection, report: Report, referenced: ReferencedReports = new Map()): ReportIssue[] {
  const issues: ReportIssue[] = [];
  const add = (path: string, message: string) => issues.push({ path, message });

  for (const [path, value] of strings(report)) {
    for (const [pattern, what] of SECRET_PATTERNS) {
      if (pattern.test(value)) add(path, `looks like it contains ${what}. Remove it and describe the situation in general terms.`);
    }
  }

  /** The kind of document a reference names, or null after adding the issue that it names nothing usable. */
  const kindOf = (value: string, path: string): Kind | null => {
    if (!isReportId(value)) {
      const doc = collection.byId.get(value);
      if (!doc) add(path, `"${value}" does not exist`);
      return doc?.kind ?? null;
    }
    const earlier = referenced.get(value);
    if (!earlier) add(path, `there is no report "${value}"`);
    else if (earlier.type !== "addition" || !earlier.kind)
      add(path, `"${value}" is ${earlier.type === "outcome" ? "an outcome" : "a dispute"}. Only an addition, which proposes a new document, can be named here.`);
    else if (earlier.status === "declined" || earlier.status === "duplicate")
      add(
        path,
        `"${value}" was ${earlier.status === "declined" ? "declined" : "marked as a duplicate"}, so it will not become a document. Check it for the maintainer's reply, then name an existing document or send a new proposal.`,
      );
    else return earlier.kind;
    return null;
  };

  /** Adds an issue for every value that appears more than once. */
  const once = (values: string[], path: (index: number) => string) => {
    const seen = new Set<string>();
    values.forEach((value, index) => {
      if (seen.has(value)) add(path(index), `"${value}" is listed more than once`);
      seen.add(value);
    });
  };

  if (report.type === "outcome") {
    if (kindOf(report.doc, "doc") === "edge-cases") add("doc", "must be the recipe, component or pattern you built from, not an edge case");

    report.edge_cases.forEach((entry, index) => {
      const target = collection.byId.get(entry.id);
      if (!target) add(`edge_cases.${index}.id`, `"${entry.id}" does not exist`);
      else if (target.kind !== "edge-cases") add(`edge_cases.${index}.id`, `"${entry.id}" is not an edge case`);
      if (["skipped", "not_applicable", "disagree"].includes(entry.result) && !entry.note)
        add(`edge_cases.${index}.note`, `a result of "${entry.result}" needs a note saying why`);
    });
    once(
      report.edge_cases.map((entry) => entry.id),
      (index) => `edge_cases.${index}.id`,
    );

    if (report.edge_cases.length === 0 && !report.notes)
      add("(body)", "an outcome report needs at least one entry in edge_cases, or notes");
  }

  if (report.type === "addition") {
    report.applies_to.forEach((value, index) => {
      const kind = kindOf(value, `applies_to.${index}`);
      if (report.kind === "edge-cases" && kind === "edge-cases") add(`applies_to.${index}`, "an edge case cannot apply to another edge case");
    });
    once(report.applies_to, (index) => `applies_to.${index}`);

    if (report.kind === "edge-cases") {
      if (report.uses.length > 0) add("uses", "an edge case has no `uses`. Name the documents it belongs to in `applies_to`.");
    } else {
      const allowed = ALLOWED_USES[report.kind];
      report.uses.forEach((use, index) => {
        const kind = kindOf(use.ref, `uses.${index}.ref`);
        if (kind && !allowed.includes(kind))
          add(`uses.${index}.ref`, `${aKind(report.kind)} cannot use ${aKind(kind)}. It can use: ${allowed.map((item) => KIND_INFO[item].plural.toLowerCase()).join(", ")}.`);
      });
      once(
        report.uses.map((use) => use.ref),
        (index) => `uses.${index}.ref`,
      );
    }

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
      const source = isReportId(report.doc) ? `the proposal ${report.doc}` : report.doc;
      return `Built from ${source}${tally ? `: ${tally}` : ""}${report.notes ? " (with notes)" : ""}`;
    }
    case "addition":
      return `New ${report.kind.replace(/s$/, "").replace("-", " ")}: ${report.title}`;
    case "dispute":
      return `Disputes ${report.doc}: ${report.claim}`;
  }
}

/** The published document a report is about, if it is about one. */
export function reportSubject(report: Report): string | null {
  const subject = report.type === "addition" ? report.applies_to.find(isId) : report.doc;
  return subject && isId(subject) ? subject : null;
}
