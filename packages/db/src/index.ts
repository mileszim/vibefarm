import { asc, eq, inArray, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import {
  REPORT_STATUS_INFO,
  checkReport,
  isReportId,
  parseReport,
  reportRefs,
  reportSubject,
  summarizeReport,
  type Collection,
  type Doc,
  type ReferencedReport,
  type Report,
  type ReportIssue,
  type Use,
} from "@vibefarm/knowledge";
import * as schema from "./schema.ts";

export * from "./schema.ts";
export * from "./reviews.ts";

export type Database = ReturnType<typeof createDb>;

export function createDb(d1: Parameters<typeof drizzle>[0]) {
  return drizzle(d1, { schema });
}

/**
 * Load every document with its relationships.
 *
 * The whole collection is a few hundred kilobytes, so the site reads all of it
 * in two queries per request and works in memory. Revisit when it stops being small.
 */
export async function loadDocs(db: Database): Promise<Doc[]> {
  const [docRows, linkRows] = await db.batch([
    db.select().from(schema.docs).orderBy(asc(schema.docs.kind), asc(schema.docs.title)),
    db.select().from(schema.links).orderBy(asc(schema.links.fromId), asc(schema.links.position)),
  ]);

  const uses = new Map<string, Use[]>();
  const appliesTo = new Map<string, string[]>();
  for (const link of linkRows) {
    if (link.rel === "uses") {
      const list = uses.get(link.fromId) ?? [];
      list.push({
        ref: link.toId,
        need: link.need ?? "required",
        scale: link.scale ?? "small",
        when: link.when ?? undefined,
        note: link.note ?? undefined,
      });
      uses.set(link.fromId, list);
    } else {
      const list = appliesTo.get(link.fromId) ?? [];
      list.push(link.toId);
      appliesTo.set(link.fromId, list);
    }
  }

  return docRows.map((row) => ({
    id: row.id,
    kind: row.kind,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    status: row.status,
    tags: row.tags,
    sources: row.sources,
    uses: uses.get(row.id) ?? [],
    appliesTo: appliesTo.get(row.id) ?? [],
    level: row.level,
    scale: row.scale,
    when: row.when,
    body: row.body,
  }));
}

export type SearchHit = { id: string; excerpt: string };

/** Marks placed around matched words in a search excerpt. */
export const HIT_OPEN = "\u0002";
export const HIT_CLOSE = "\u0003";

/**
 * Turn what someone typed into an FTS5 query: every word must match, and the
 * last word matches as a prefix. Quoting each word keeps FTS5 syntax out of reach.
 *
 * With `match: "any"`, a document matches if it has any of the longer words,
 * ranked by how well it matches. That is for finding documents similar to a
 * passage of text, such as a proposal's title and summary.
 */
export function toFtsQuery(input: string, match: "all" | "any" = "all"): string | null {
  const all = input.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  if (match === "any") {
    const words = [...new Set(all.filter((word) => word.length > 3 && !STOP_WORDS.has(word)))].slice(0, 24);
    return words.length > 0 ? words.map((word) => `"${word}"`).join(" OR ") : null;
  }
  const words = all.slice(0, 8);
  if (words.length === 0) return null;
  return words.map((word, index) => `"${word}"${index === words.length - 1 ? "*" : ""}`).join(" ");
}

const STOP_WORDS = new Set(["this", "that", "with", "from", "when", "what", "which", "their", "there", "they", "have", "been", "were", "should", "would", "could", "into", "than", "then", "them", "only", "also", "after", "before", "about", "does", "must", "instead"]);

export async function searchDocs(db: Database, input: string, limit = 30, match: "all" | "any" = "all"): Promise<SearchHit[]> {
  const query = toFtsQuery(input, match);
  if (!query) return [];
  // `values` rather than `all`: it returns rows as arrays with every driver, including the scripts' proxy.
  const rows = await db.values<[string, string]>(sql`
    SELECT id, snippet(docs_fts, 3, ${HIT_OPEN}, ${HIT_CLOSE}, ' … ', 28) AS excerpt
    FROM docs_fts
    WHERE docs_fts MATCH ${query}
    ORDER BY bm25(docs_fts, 0.0, 10.0, 5.0, 1.0)
    LIMIT ${limit}
  `);
  return rows.map(([id, excerpt]) => ({ id, excerpt }));
}

export type StoredReport = { row: schema.ReportRow; created: boolean };

/**
 * Put a report in the inbox. Sending the same report twice stores it once and
 * returns the first copy, so a retried request is harmless.
 */
export async function insertReport(db: Database, report: Report, id: string, fingerprint: string): Promise<StoredReport> {
  const inserted = await db
    .insert(schema.reports)
    .values({
      id,
      type: report.type,
      docId: reportSubject(report),
      summary: summarizeReport(report),
      payload: report,
      fingerprint,
      agent: report.agent ?? null,
      createdAt: new Date(),
    })
    .onConflictDoNothing({ target: schema.reports.fingerprint })
    .returning();
  if (inserted[0]) return { row: inserted[0], created: true };

  const existing = await db.select().from(schema.reports).where(eq(schema.reports.fingerprint, fingerprint)).limit(1);
  if (!existing[0]) throw new Error("report was neither inserted nor found");
  return { row: existing[0], created: false };
}

export async function getReport(db: Database, id: string): Promise<schema.ReportRow | null> {
  if (!isReportId(id)) return null;
  const rows = await db.select().from(schema.reports).where(eq(schema.reports.id, id)).limit(1);
  return rows[0] ?? null;
}

/**
 * The earlier reports that a report names by ID in place of a document (see
 * `reportRefs`), keyed by ID. An ID that matches no report is left out, and
 * `checkReport` then says it does not exist.
 */
export async function loadReferencedReports(db: Database, report: Report): Promise<Map<string, ReferencedReport>> {
  const ids = reportRefs(report);
  if (ids.length === 0) return new Map();
  const rows = await db.select().from(schema.reports).where(inArray(schema.reports.id, ids));
  return new Map(rows.map((row) => [row.id, referencedReport(row)]));
}

/** What another report, or drafting, needs to know about a stored report. */
export function referencedReport(row: schema.ReportRow): ReferencedReport {
  const payload = row.payload;
  return {
    id: row.id,
    type: row.type,
    status: row.status,
    kind: payload.type === "addition" ? payload.kind : null,
    title: payload.type === "addition" ? payload.title : null,
    summary: payload.type === "addition" ? payload.summary : null,
    resultDocId: row.resultDocId,
  };
}

const ID_ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789";

/** `rpt_` plus 24 random characters: about 120 bits, so the ID can serve as a private link. */
function newReportId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return `rpt_${Array.from(bytes, (byte) => ID_ALPHABET[byte % ID_ALPHABET.length]).join("")}`;
}

async function fingerprintOf(value: unknown): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(value)));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export type SubmitResult =
  | { ok: true; row: schema.ReportRow; created: boolean }
  | { ok: false; reason: "shape" | "content"; issues: ReportIssue[] };

/**
 * The one way a report gets into the inbox, whatever it arrived through:
 * check its shape, check it against the collection, store it once.
 */
export async function submitReport(db: Database, collection: Collection, input: unknown): Promise<SubmitResult> {
  const parsed = parseReport(input);
  if (!parsed.report) return { ok: false, reason: "shape", issues: parsed.issues };

  const issues = checkReport(collection, parsed.report, await loadReferencedReports(db, parsed.report));
  if (issues.length > 0) return { ok: false, reason: "content", issues };

  const stored = await insertReport(db, parsed.report, newReportId(), await fingerprintOf(parsed.report));
  return { ok: true, ...stored };
}

/** What the sender is told about the automated first read. Labelled, so no one mistakes it for a decision. */
export const AUTOMATED_REVIEW_NOTE =
  "An automated first read by a language model, not a decision. A maintainer reads every report, decides, and may overrule it.";

/**
 * What the sender of a report is shown about it. The payload is not echoed
 * back. Of the automated review, only the verdict and the reply written for
 * the sender are shown; the reasons and concerns are for the maintainer.
 */
export function publicReport(row: schema.ReportRow, baseUrl: string, review: schema.ReviewRow | null = null) {
  return {
    id: row.id,
    type: row.type,
    summary: row.summary,
    status: row.status,
    status_meaning: REPORT_STATUS_INFO[row.status],
    resolution: row.resolution,
    // Once an addition is accepted, the document it became. Later reports can name it instead of this report's ID.
    document: row.status === "accepted" ? row.resultDocId : null,
    automated_review:
      review && review.state === "done" && review.verdict && review.reply
        ? {
            note: AUTOMATED_REVIEW_NOTE,
            recommended: review.verdict,
            reply: review.reply,
            reviewed_at: (review.completedAt ?? review.createdAt).toISOString(),
          }
        : null,
    created_at: row.createdAt.toISOString(),
    resolved_at: row.resolvedAt?.toISOString() ?? null,
    check: `${baseUrl}/api/reports/${row.id}`,
  };
}
