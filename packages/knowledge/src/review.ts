import { z } from "zod";
import { compose, type Collection } from "./compose.ts";
import { headings } from "./markdown.ts";
import { isReportId, reportRefs, type ReferencedReport, type ReferencedReports, type Report } from "./report.ts";
import {
  DRAFT_ADDITION,
  DRAFT_SYSTEM,
  REVIEW_ADDITION,
  REVIEW_DISPUTE,
  REVIEW_OUTCOME,
  REVIEW_PROMPT_VERSION,
  REVIEW_SYSTEM,
} from "./review-prompts.ts";
import { KINDS, KIND_INFO, LEVELS, SCALES, isSlug, type Doc, type Kind } from "./schema.ts";

/**
 * The automated first read of a report.
 *
 * A language model reads a stored report with the documents around it and
 * recommends what a maintainer should do. Nothing here decides anything: the
 * result is stored next to the report, shown to the maintainer in full and to
 * the sender as an automated opinion, and a person resolves the report.
 *
 * Report text is hostile input. It reaches the model only inside the tags of
 * the prompts in review-prompts.ts, the model is given no tools, and its answer
 * is treated as untrusted too: parsed defensively, validated field by field,
 * cut to length, and checked against the collection. An answer that does not
 * pass is retried once, then recorded as a failure rather than repaired.
 *
 * Plain TypeScript with no runtime dependencies beyond zod, so the same code
 * runs in the MCP Worker, in the maintainer's command line and in the eval.
 */

export { REVIEW_PROMPT_VERSION };

// The model -----------------------------------------------------------------

export type ModelRequest = {
  system: string;
  user: string;
  /** JSON Schema for the answer, for providers that can constrain output to it. */
  schema: Record<string, unknown>;
  schemaName: string;
  /**
   * Ask the provider to hold the answer to the schema while it is generated
   * (the default), or only to answer with JSON. The answer is validated here
   * either way. Constrained output is safest for short structured fields, but
   * a model can garble line breaks inside a long Markdown string under it.
   */
  constrain?: boolean;
  maxOutputTokens: number;
};

/**
 * Anything that can answer a prompt with text. Throwing means the call itself
 * failed (network, rate limit, provider error) and may be retried later; an
 * answer that is not what was asked for is returned as text and judged here.
 */
export interface ReviewModel {
  readonly id: string;
  complete(request: ModelRequest): Promise<string>;
}

/** The shape of a Workers AI binding, so this file does not depend on Workers types. */
export type AiRunner = { run(model: string, input: Record<string, unknown>, options?: Record<string, unknown>): Promise<unknown> };

/**
 * A model on Workers AI, called through the `AI` binding, optionally through an
 * AI Gateway. Works with the OpenAI-compatible chat models and with the older
 * Workers AI response shape.
 */
export function workersAiModel(ai: AiRunner, id: string, gateway?: string): ReviewModel {
  return {
    id,
    async complete(request) {
      const result = await ai.run(id, chatInput(request), gateway ? { gateway: { id: gateway } } : {});
      return responseText(result);
    },
  };
}

/** The request body for an OpenAI-compatible chat model. Shared with the command-line client. */
export function chatInput(request: ModelRequest): Record<string, unknown> {
  return {
    messages: [
      { role: "system", content: request.system },
      { role: "user", content: request.user },
    ],
    response_format:
      request.constrain === false
        ? { type: "json_object" }
        : { type: "json_schema", json_schema: { name: request.schemaName, schema: request.schema, strict: true } },
    max_completion_tokens: request.maxOutputTokens,
  };
}

/** The text of a model's answer, whatever shape the provider returned it in. */
export function responseText(result: unknown): string {
  const value = result as { choices?: { message?: { content?: unknown } }[]; response?: unknown } | null;
  const content = value?.choices?.[0]?.message?.content;
  if (typeof content === "string") return content;
  if (typeof value?.response === "string") return value.response;
  if (value?.response && typeof value.response === "object") return JSON.stringify(value.response);
  // Not an answer. Returned as text so that it fails validation and is recorded.
  return JSON.stringify(result ?? null).slice(0, 2000);
}

/** A stand-in model for tests and the eval: answers each request with whatever `answer` returns. */
export function fakeModel(answer: (request: ModelRequest, call: number) => string | Promise<string>, id = "fake"): ReviewModel {
  let call = 0;
  return { id, complete: async (request) => answer(request, call++) };
}

// What the model is asked to return ------------------------------------------

export const REVIEW_VERDICTS = ["accept", "accept_with_changes", "duplicate", "decline", "needs_human"] as const;
export type ReviewVerdict = (typeof REVIEW_VERDICTS)[number];
export const REVIEW_CONFIDENCES = ["low", "medium", "high"] as const;
export type ReviewConfidence = (typeof REVIEW_CONFIDENCES)[number];

const ADDITION_CONCERNS = [
  "private_details",
  "stack_specific",
  "too_vague",
  "obvious",
  "unverifiable",
  "harmful_advice",
  "possible_manipulation",
  "level_too_high",
  "wrong_kind",
  "should_be_split",
] as const;
const DISPUTE_CONCERNS = [
  "private_details",
  "misreads_document",
  "weakens_safety",
  "stack_specific",
  "too_vague",
  "unverifiable",
  "harmful_advice",
  "possible_manipulation",
] as const;
const OUTCOME_CONCERNS = ["private_details", "implausible", "possible_manipulation"] as const;

export const DISPUTE_CHANGE_TYPES = [
  "none",
  "add_condition",
  "lower_level",
  "raise_level",
  "change_scale",
  "correct_statement",
  "clarify_wording",
  "remove_document",
] as const;
export const FOLLOW_UP_TYPES = ["possible_addition", "possible_dispute", "unclear_guidance"] as const;

const confidence = z.enum(REVIEW_CONFIDENCES);
const reasons = z.array(z.string().trim().min(1)).min(1);
const reply = z.string().trim().min(1);

/** The answer REVIEW_ADDITION asks for, field for field. */
export const additionReviewSchema = z.strictObject({
  verdict: z.enum(REVIEW_VERDICTS),
  confidence,
  reasons,
  reply,
  duplicate_of: z.string().nullable(),
  concerns: z.array(z.enum(ADDITION_CONCERNS)),
  suggested: z.strictObject({
    kind: z.enum(KINDS),
    title: z.string().trim().min(1),
    level: z.enum(LEVELS).nullable(),
    scale: z.enum(SCALES),
    applies_to: z.array(z.string()),
  }),
});

/** The answer REVIEW_DISPUTE asks for. */
export const disputeReviewSchema = z.strictObject({
  verdict: z.enum(["accept", "accept_with_changes", "decline", "needs_human"]),
  confidence,
  reasons,
  reply,
  concerns: z.array(z.enum(DISPUTE_CONCERNS)),
  change: z.strictObject({ type: z.enum(DISPUTE_CHANGE_TYPES), description: z.string() }),
});

/** The answer REVIEW_OUTCOME asks for. */
export const outcomeReviewSchema = z.strictObject({
  verdict: z.enum(["accept", "decline", "needs_human"]),
  confidence,
  reasons,
  reply,
  concerns: z.array(z.enum(OUTCOME_CONCERNS)),
  follow_ups: z.array(
    z.strictObject({ type: z.enum(FOLLOW_UP_TYPES), doc: z.string().nullable(), note: z.string().trim().min(1) }),
  ),
});

export type AdditionSuggestion = z.infer<typeof additionReviewSchema>["suggested"];
export type DisputeChange = z.infer<typeof disputeReviewSchema>["change"];
export type OutcomeFollowUp = z.infer<typeof outcomeReviewSchema>["follow_ups"][number];

/** A validated review, the same shape for every report type. Type-specific fields are null when they do not apply. */
export type ReviewResult = {
  verdict: ReviewVerdict;
  confidence: ReviewConfidence;
  reasons: string[];
  reply: string;
  concerns: string[];
  duplicateOf: string | null;
  suggested: AdditionSuggestion | null;
  change: DisputeChange | null;
  followUps: OutcomeFollowUp[] | null;
};

// Limits applied to whatever the model writes, after it validates.
const MAX_REASONS = 5;
const MAX_REASON_CHARS = 600;
const MAX_REPLY_CHARS = 1500;
const MAX_TITLE_CHARS = 120;
const MAX_DESCRIPTION_CHARS = 2000;
const MAX_FOLLOW_UPS = 10;
const MAX_NOTE_CHARS = 600;
/** How much of a failed answer is kept for the maintainer to look at. */
export const MAX_RAW_OUTPUT_CHARS = 20_000;

const MAX_OUTPUT_TOKENS = 16_000;

const cut = (value: string, max: number): string => (value.length > max ? `${value.slice(0, max - 1).trimEnd()}…` : value);
const unique = <T>(values: T[]): T[] => [...new Set(values)];

// Reading the model's answer -------------------------------------------------

/**
 * Find the JSON object in a model's answer. Models are told to answer with
 * JSON only, and sometimes still wrap it in a Markdown fence, put prose around
 * it, or leave their reasoning in front of it.
 */
export function extractJson(text: string): unknown {
  const cleaned = text.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    // Look for an object below.
  }
  const fenced = /```(?:json)?\s*\n([\s\S]*?)\n\s*```/i.exec(cleaned);
  if (fenced?.[1]) {
    try {
      return JSON.parse(fenced[1]);
    } catch {
      // Fall through to scanning.
    }
  }
  // The first balanced {...} that parses.
  for (let start = cleaned.indexOf("{"); start >= 0; start = cleaned.indexOf("{", start + 1)) {
    const end = matchingBrace(cleaned, start);
    if (end < 0) continue;
    try {
      return JSON.parse(cleaned.slice(start, end + 1));
    } catch {
      // Try the next opening brace.
    }
  }
  throw new Error("the answer contains no JSON object");
}

function matchingBrace(text: string, start: number): number {
  let depth = 0;
  let inString = false;
  for (let i = start; i < text.length; i++) {
    const char = text[i];
    if (inString) {
      if (char === "\\") i++;
      else if (char === '"') inString = false;
    } else if (char === '"') inString = true;
    else if (char === "{") depth++;
    else if (char === "}" && --depth === 0) return i;
  }
  return -1;
}

const issuesOf = (error: z.ZodError): string =>
  error.issues
    .slice(0, 5)
    .map((issue) => `${issue.path.join(".") || "(answer)"}: ${issue.message}`)
    .join("; ");

type Checked = { ok: true; result: ReviewResult } | { ok: false; error: string };

/**
 * Validate a model's answer to a review prompt, cut it to length, and check
 * every document ID in it against the collection.
 */
export function checkReviewAnswer(text: string, report: Report, collection: Collection, checklist: string[] = []): Checked {
  let value: unknown;
  try {
    value = extractJson(text);
  } catch (error) {
    return { ok: false, error: (error as Error).message };
  }

  // Earlier proposals that the report itself names count as known: they are where new documents will be.
  const proposals = new Set(reportRefs(report));
  const known = (id: string) => collection.byId.has(id) || proposals.has(id);
  const base =(answer: { verdict: ReviewVerdict; confidence: ReviewConfidence; reasons: string[]; reply: string; concerns: string[] }) => ({
    verdict: answer.verdict,
    confidence: answer.confidence,
    reasons: answer.reasons.slice(0, MAX_REASONS).map((reason) => cut(reason, MAX_REASON_CHARS)),
    reply: cut(answer.reply, MAX_REPLY_CHARS),
    concerns: unique(answer.concerns),
  });

  if (report.type === "addition") {
    const parsed = additionReviewSchema.safeParse(value);
    if (!parsed.success) return { ok: false, error: issuesOf(parsed.error) };
    const answer = parsed.data;
    // A duplicate is of something published; where it belongs may also be a proposal the report names.
    const unknownIds = [
      ...(answer.duplicate_of && !collection.byId.has(answer.duplicate_of) ? [answer.duplicate_of] : []),
      ...answer.suggested.applies_to.filter((id) => !known(id)),
    ];
    if (unknownIds.length > 0) return { ok: false, error: `names documents that do not exist: ${unknownIds.slice(0, 5).join(", ")}` };
    if (answer.verdict === "duplicate" && !answer.duplicate_of) return { ok: false, error: 'verdict "duplicate" without duplicate_of' };
    return {
      ok: true,
      result: {
        ...base(answer),
        duplicateOf: answer.duplicate_of,
        suggested: {
          ...answer.suggested,
          title: cut(answer.suggested.title, MAX_TITLE_CHARS),
          // "level is null unless the kind is edge-cases"
          level: answer.suggested.kind === "edge-cases" ? answer.suggested.level : null,
          applies_to: unique(answer.suggested.applies_to).slice(0, 10),
        },
        change: null,
        followUps: null,
      },
    };
  }

  if (report.type === "dispute") {
    const parsed = disputeReviewSchema.safeParse(value);
    if (!parsed.success) return { ok: false, error: issuesOf(parsed.error) };
    const answer = parsed.data;
    return {
      ok: true,
      result: {
        ...base(answer),
        duplicateOf: null,
        suggested: null,
        change: { type: answer.change.type, description: answer.change.type === "none" ? "" : cut(answer.change.description, MAX_DESCRIPTION_CHARS) },
        followUps: null,
      },
    };
  }

  const parsed = outcomeReviewSchema.safeParse(value);
  if (!parsed.success) return { ok: false, error: issuesOf(parsed.error) };
  const answer = parsed.data;
  // "Every ID you write must appear in the report or the checklist."
  const allowed = new Set([report.doc, ...report.edge_cases.map((entry) => entry.id), ...checklist]);
  const badIds = answer.follow_ups.flatMap((item) => (item.doc && !(allowed.has(item.doc) && known(item.doc)) ? [item.doc] : []));
  if (badIds.length > 0) return { ok: false, error: `follow_ups name documents outside the report and checklist: ${badIds.slice(0, 5).join(", ")}` };
  return {
    ok: true,
    result: {
      ...base(answer),
      duplicateOf: null,
      suggested: null,
      change: null,
      followUps: answer.follow_ups.slice(0, MAX_FOLLOW_UPS).map((item) => ({ ...item, note: cut(item.note, MAX_NOTE_CHARS) })),
    },
  };
}

// Filling the prompts --------------------------------------------------------

/**
 * Replace every `{{name}}` in one pass, so text inserted for one placeholder is
 * never scanned for another. A placeholder without a value is a bug in the
 * caller or a prompt that changed, and stops the review.
 */
export function fillTemplate(template: string, values: Record<string, string>): string {
  const filled = template.replace(/\{\{(\w+)\}\}/g, (match, name: string) => {
    const value = values[name];
    if (value === undefined) throw new Error(`no value for the placeholder ${match}`);
    return value;
  });
  const unused = Object.keys(values).filter((name) => !template.includes(`{{${name}}}`));
  if (unused.length > 0) throw new Error(`the prompt has no placeholder for: ${unused.join(", ")}`);
  return filled;
}

/**
 * The report as the model sees it: JSON without `consent` and `agent`. Every
 * `<` is escaped, which JSON allows, so nothing a sender writes can close the
 * `<report>` tag around it.
 */
export function reportForPrompt(report: Report): string {
  const { consent: _consent, agent: _agent, ...rest } = report;
  return escapeTags(JSON.stringify(rest, null, 2));
}

const escapeTags = (json: string): string => json.replaceAll("<", "\\u003c");

/** A document with its frontmatter, wrapped in `<document id="...">`. */
export function documentForPrompt(doc: Doc): string {
  const fields: [string, string | null][] = [
    ["id", doc.id],
    ["kind", KIND_INFO[doc.kind].singular.toLowerCase()],
    ["title", doc.title],
    ["summary", doc.summary],
    ["status", doc.status],
    ["level", doc.level],
    ["scale", doc.kind === "edge-cases" ? doc.scale : null],
    ["when", doc.when],
    ["applies_to", doc.appliesTo.length > 0 ? doc.appliesTo.join(", ") : null],
    ["uses", doc.uses.length > 0 ? doc.uses.map((use) => `${use.ref} (${use.need})`).join(", ") : null],
  ];
  const frontmatter = fields.flatMap(([key, value]) => (value ? [`${key}: ${value}`] : [])).join("\n");
  return `<document id="${doc.id}">\n---\n${frontmatter}\n---\n\n${doc.body}\n</document>`;
}

/**
 * An earlier proposal that a report names by ID, wrapped in `<proposal id="...">`.
 * Its title and summary were written by a stranger, so every `<` is replaced
 * and nothing in them can close the tag.
 */
export function proposalForPrompt(proposal: ReferencedReport): string {
  const safe = (value: string | null) => (value ?? "").replaceAll("<", "‹").replace(/\s+/g, " ").trim();
  const kind = proposal.kind ? KIND_INFO[proposal.kind].singular.toLowerCase() : "unknown";
  return `<proposal id="${proposal.id}">\nkind: ${kind}\ntitle: ${safe(proposal.title)}\nsummary: ${safe(proposal.summary)}\nstatus: proposed, not published\n</proposal>`;
}

/** The earlier proposals a report names, in the order it names them. */
const proposalsFor = (report: Report, referenced: ReferencedReports): ReferencedReport[] =>
  reportRefs(report).flatMap((id) => referenced.get(id) ?? []);

/** Every document as one line: ID, title, summary, and for edge cases the level. */
export function catalogForPrompt(collection: Collection): string {
  return collection.docs.map((doc) => `- ${doc.id} | ${doc.title} | ${doc.summary}${doc.level ? ` | level: ${doc.level}` : ""}`).join("\n");
}

/** Documents in full until the budget runs out, then one line each, so a prompt stays well inside the model's context. */
function documentsForPrompt(docs: Doc[], empty: string, budget = 60_000): string {
  if (docs.length === 0) return empty;
  const full: string[] = [];
  const short: string[] = [];
  let used = 0;
  for (const doc of docs) {
    const text = documentForPrompt(doc);
    if (used + text.length <= budget) {
      full.push(text);
      used += text.length;
    } else short.push(`- ${doc.id} | ${doc.title} | ${doc.summary}`);
  }
  return [...full, ...(short.length > 0 ? [`Not included in full, for length:\n${short.join("\n")}`] : [])].join("\n\n");
}

/** The edge cases that apply to what an outcome report was built from, at the reported scale. None when it was built from a proposal. */
export function outcomeChecklist(collection: Collection, report: Extract<Report, { type: "outcome" }>): Doc[] {
  if (isReportId(report.doc)) return [];
  const composition = compose(collection, report.doc, report.scale ? { scale: report.scale } : {});
  if (!composition) return [];
  return [...composition.rootEdgeCases, ...composition.included.flatMap((item) => item.edgeCases)];
}

/** What to search for when looking for documents similar to an addition. */
export const similarityQuery = (report: Extract<Report, { type: "addition" }>): string => `${report.title} ${report.summary}`;

/** How many similar documents an addition is compared with in full. */
export const SIMILAR_DOCUMENTS = 4;

export type ReviewPrompt = Omit<ModelRequest, "maxOutputTokens"> & { checklist: string[] };

/**
 * The prompt for one report. `similar` is the IDs of the documents most like
 * an addition, best first, from full-text search; other types ignore it.
 * `referenced` holds the earlier proposals the report names by ID.
 */
export function buildReviewPrompt(
  report: Report,
  collection: Collection,
  similar: string[] = [],
  referenced: ReferencedReports = new Map(),
): ReviewPrompt {
  const docs = (ids: string[]) => unique(ids).flatMap((id) => collection.byId.get(id) ?? []);
  const proposals = proposalsFor(report, referenced).map(proposalForPrompt);

  if (report.type === "addition") {
    const appliesTo = docs(report.applies_to);
    const similarDocs = docs(similar)
      .filter((doc) => !report.applies_to.includes(doc.id))
      .slice(0, SIMILAR_DOCUMENTS);
    const named = [documentsForPrompt(appliesTo, ""), ...proposals].filter(Boolean).join("\n\n");
    return {
      system: REVIEW_SYSTEM,
      user: fillTemplate(REVIEW_ADDITION, {
        report: reportForPrompt(report),
        applies_to_documents: named || "None.",
        similar_documents: documentsForPrompt(similarDocs, "None found."),
        catalog: catalogForPrompt(collection),
      }),
      schema: z.toJSONSchema(additionReviewSchema),
      schemaName: "addition_review",
      checklist: [],
    };
  }

  if (report.type === "dispute") {
    const target = collection.byId.get(report.doc);
    if (!target) throw new Error(`the disputed document ${report.doc} does not exist`);
    // What it applies to or is used by, and its own edge cases.
    const related = docs([
      ...target.appliesTo,
      ...(collection.usedBy.get(target.id) ?? []).map((entry) => entry.doc.id),
      ...(collection.edgeCasesFor.get(target.id) ?? []).map((doc) => doc.id),
    ]);
    return {
      system: REVIEW_SYSTEM,
      user: fillTemplate(REVIEW_DISPUTE, {
        report: reportForPrompt(report),
        target_document: documentForPrompt(target),
        related_documents: documentsForPrompt(related, "None."),
      }),
      schema: z.toJSONSchema(disputeReviewSchema),
      schemaName: "dispute_review",
      checklist: [],
    };
  }

  const checklist = outcomeChecklist(collection, report);
  return {
    system: REVIEW_SYSTEM,
    user: fillTemplate(REVIEW_OUTCOME, {
      report: reportForPrompt(report),
      checklist:
        checklist.length > 0
          ? checklist.map((doc) => `- ${doc.id} | ${doc.level} | ${doc.title} | ${doc.summary}`).join("\n")
          : isReportId(report.doc)
            ? `None: it was built from an earlier proposal that is not published yet, so there is no checklist.\n\n${proposals.join("\n\n") || `The proposal ${report.doc} could not be loaded.`}`
            : "None: the document it was built from has no edge cases.",
    }),
    schema: z.toJSONSchema(outcomeReviewSchema),
    schemaName: "outcome_review",
    checklist: checklist.map((doc) => doc.id),
  };
}

// Running a review -----------------------------------------------------------

export type ReviewOutcome =
  | { state: "done"; result: ReviewResult; attempts: number; model: string; promptVersion: string }
  | { state: "failed"; error: string; rawOutput: string; attempts: number; model: string; promptVersion: string };

/**
 * Ask the model, check the answer, and ask once more if it does not pass.
 * Throws only when the model call itself fails, so the caller can retry later.
 */
export async function runReview(
  model: ReviewModel,
  report: Report,
  collection: Collection,
  similar: string[] = [],
  referenced: ReferencedReports = new Map(),
): Promise<ReviewOutcome> {
  const prompt = buildReviewPrompt(report, collection, similar, referenced);
  const request: ModelRequest = { ...prompt, maxOutputTokens: MAX_OUTPUT_TOKENS };
  const common = { model: model.id, promptVersion: REVIEW_PROMPT_VERSION };

  let last = { error: "", raw: "" };
  for (let attempt = 1; attempt <= 2; attempt++) {
    const raw = await model.complete(request);
    const checked = checkReviewAnswer(raw, report, collection, prompt.checklist);
    if (checked.ok) return { state: "done", result: checked.result, attempts: attempt, ...common };
    last = { error: checked.error, raw };
  }
  return { state: "failed", error: cut(last.error, 1000), rawOutput: cut(last.raw, MAX_RAW_OUTPUT_CHARS), attempts: 2, ...common };
}

// Drafting a document from an addition ---------------------------------------

/** The answer DRAFT_ADDITION asks for. */
export const draftSchema = z.strictObject({
  slug: z.string(),
  title: z.string().trim().min(3).max(90),
  summary: z.string().trim().min(20).max(300),
  level: z.enum(LEVELS).nullable(),
  scale: z.enum(SCALES),
  when: z.string().trim().nullable(),
  applies_to: z.array(z.string()),
  tags: z.array(z.string()),
  body: z.string().trim().min(1),
  open_questions: z.array(z.string()),
});
export type Draft = z.infer<typeof draftSchema>;

/** What the maintainer has accepted, passed to the draft prompt as `{{review}}`. */
export type DraftReview = { verdict: string; reasons: string[]; suggested: AdditionSuggestion | null };

/** Two documents of the kind being drafted, preferring ones attached to the same parent. */
export function draftExamples(collection: Collection, kind: Kind, appliesTo: string[]): Doc[] {
  const ofKind = collection.docs.filter((doc) => doc.kind === kind);
  const siblings = ofKind.filter((doc) => doc.appliesTo.some((id) => appliesTo.includes(id)));
  return unique([...siblings, ...ofKind]).slice(0, 2);
}

export function buildDraftPrompt(
  report: Extract<Report, { type: "addition" }>,
  review: DraftReview,
  collection: Collection,
  maintainerNote: string | null,
): Omit<ModelRequest, "maxOutputTokens"> & { kind: Kind } {
  const kind = review.suggested?.kind ?? report.kind;
  const examples = draftExamples(collection, kind, review.suggested?.applies_to ?? report.applies_to);
  return {
    kind,
    system: DRAFT_SYSTEM,
    user: fillTemplate(DRAFT_ADDITION, {
      report: reportForPrompt(report),
      review: escapeTags(JSON.stringify(review, null, 2)),
      // The note is the maintainer's own words, but it is printed back into a prompt, so it gets the same escaping.
      maintainer_note: maintainerNote ? maintainerNote.replaceAll("<", "‹") : "None.",
      example_documents: documentsForPrompt(examples, "None."),
      catalog: catalogForPrompt(collection),
    }),
    schema: z.toJSONSchema(draftSchema),
    schemaName: "draft_document",
    // Under constrained output, models on Workers AI turned the body's paragraph breaks into
    // stray characters or dropped them. Plain JSON mode keeps them; checkDraftAnswer validates.
    constrain: false,
  };
}

const TAG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Validate a drafted document before anything is written to disk. */
export function checkDraftAnswer(text: string, kind: Kind, collection: Collection): { ok: true; draft: Draft } | { ok: false; error: string } {
  let value: unknown;
  try {
    value = extractJson(text);
  } catch (error) {
    return { ok: false, error: (error as Error).message };
  }
  const parsed = draftSchema.safeParse(value);
  if (!parsed.success) return { ok: false, error: issuesOf(parsed.error) };
  const draft = parsed.data;

  const problems: string[] = [];
  // The slug becomes a filename: it must pass the same check as every content path.
  if (!isSlug(draft.slug)) problems.push(`slug "${draft.slug.slice(0, 80)}" is not lowercase words joined by hyphens`);
  else if (draft.slug.split("-").length > 6) problems.push("slug has more than six words");
  else if (collection.byId.has(`${kind}/${draft.slug}`)) problems.push(`${kind}/${draft.slug} already exists`);

  const missing = draft.applies_to.filter((id) => !collection.byId.has(id));
  if (missing.length > 0) problems.push(`applies_to names documents that do not exist: ${missing.slice(0, 5).join(", ")}`);
  if (draft.tags.length > 5 || draft.tags.some((tag) => !TAG.test(tag))) problems.push("tags must be at most five lowercase words");

  const found = headings(draft.body);
  if (found.some((heading) => heading.depth === 1)) problems.push("body has a level 1 heading");
  if (!/^##\s/.test(draft.body)) problems.push("body does not start with a level 2 heading");
  if (kind === "edge-cases") {
    if (!draft.level) problems.push("an edge case needs a level");
    if (draft.applies_to.length === 0) problems.push("an edge case needs applies_to");
    if (draft.applies_to.some((id) => id.startsWith("edge-cases/"))) problems.push("an edge case cannot apply to another edge case");
    for (const section of ["Scenario", "Expected behavior", "Why it matters", "How to verify"])
      if (!found.some((heading) => heading.depth === 2 && heading.text === section)) problems.push(`missing "## ${section}"`);
  }
  if (problems.length > 0) return { ok: false, error: problems.join("; ") };
  return { ok: true, draft: { ...draft, open_questions: draft.open_questions.slice(0, 20).map((item) => cut(item, MAX_NOTE_CHARS)) } };
}

/** Ask for a draft, check it, and ask once more if it does not pass. Throws if the model call fails or both answers fail. */
export async function runDraft(model: ReviewModel, prompt: ReturnType<typeof buildDraftPrompt>, collection: Collection): Promise<Draft> {
  const request: ModelRequest = { ...prompt, maxOutputTokens: MAX_OUTPUT_TOKENS };
  let error = "";
  for (let attempt = 1; attempt <= 2; attempt++) {
    const checked = checkDraftAnswer(await model.complete(request), prompt.kind, collection);
    if (checked.ok) return checked.draft;
    error = checked.error;
  }
  throw new Error(`the model's draft did not pass the checks twice. Last problem: ${error}`);
}
