import { sql } from "drizzle-orm";
import { index, integer, primaryKey, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import type {
  AdditionSuggestion,
  DisputeChange,
  Kind,
  Level,
  Need,
  OutcomeFollowUp,
  Report,
  ReportStatus,
  ReportType,
  ReviewConfidence,
  ReviewVerdict,
  Scale,
  Source,
  Status,
} from "@vibefarm/knowledge";

/**
 * Two groups of tables.
 *
 * `docs` and `links` are a read model. The Markdown files under `content/` are
 * the source of truth; `pnpm db:setup` rebuilds these tables from them and the
 * website never writes to them.
 *
 * `reports` is the inbox: what agents and people send back. The website only
 * ever inserts into it. Nothing in it is published.
 *
 * `reviews` holds the automated first read of each report: a model's
 * recommendation for the maintainer. It never changes a report's status.
 */

export const docs = sqliteTable(
  "docs",
  {
    /** `<kind>/<slug>`, which is also the URL path. */
    id: text("id").primaryKey(),
    kind: text("kind").$type<Kind>().notNull(),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    summary: text("summary").notNull(),
    status: text("status").$type<Status>().notNull(),
    /** Edge cases only. */
    level: text("level").$type<Level>(),
    scale: text("scale").$type<Scale>().notNull(),
    when: text("when_condition"),
    tags: text("tags", { mode: "json" }).$type<string[]>().notNull(),
    sources: text("sources", { mode: "json" }).$type<Source[]>().notNull(),
    body: text("body").notNull(),
    /** Identifies the sync run that last wrote this row, so stale rows can be removed. */
    syncId: text("sync_id").notNull(),
  },
  (table) => [index("docs_kind_idx").on(table.kind)],
);

export const links = sqliteTable(
  "links",
  {
    fromId: text("from_id").notNull(),
    toId: text("to_id").notNull(),
    /** `uses`: from depends on to. `applies_to`: from is an edge case of to. */
    rel: text("rel").$type<"uses" | "applies_to">().notNull(),
    position: integer("position").notNull(),
    need: text("need").$type<Need>(),
    scale: text("scale").$type<Scale>(),
    when: text("when_condition"),
    note: text("note"),
    syncId: text("sync_id").notNull(),
  },
  (table) => [primaryKey({ columns: [table.fromId, table.toId, table.rel] }), index("links_to_idx").on(table.toId)],
);

export const reports = sqliteTable(
  "reports",
  {
    /** `rpt_` followed by random characters. Unguessable, so it doubles as the status link. */
    id: text("id").primaryKey(),
    type: text("type").$type<ReportType>().notNull(),
    /** The document the report is about. Null for an addition that stands alone, such as a new recipe. */
    docId: text("doc_id"),
    /** One line for listing the inbox. */
    summary: text("summary").notNull(),
    /** The validated request body. */
    payload: text("payload", { mode: "json" }).$type<Report>().notNull(),
    /** Hash of the payload, so the same report sent twice is stored once. */
    fingerprint: text("fingerprint").notNull(),
    agent: text("agent"),
    status: text("status").$type<ReportStatus>().notNull().default("received"),
    /** A maintainer's reply to whoever sent the report. */
    resolution: text("resolution"),
    /**
     * Additions: the document the report became, recorded when it is drafted or
     * set by a maintainer. Later reports may name this report by its ID; drafting
     * them replaces that ID with this one.
     */
    resultDocId: text("result_doc_id"),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    resolvedAt: integer("resolved_at", { mode: "timestamp" }),
  },
  (table) => [
    uniqueIndex("reports_fingerprint_idx").on(table.fingerprint),
    index("reports_status_idx").on(table.status, table.createdAt),
    index("reports_doc_idx").on(table.docId),
  ],
);

export const REVIEW_STATES = ["pending", "done", "failed"] as const;
export type ReviewState = (typeof REVIEW_STATES)[number];
/** `auto`: queued when the report arrived, at most one per report and prompt version. `manual`: run again by a maintainer. */
export type ReviewTrigger = "auto" | "manual";

export const reviews = sqliteTable(
  "reviews",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    reportId: text("report_id")
      .notNull()
      .references(() => reports.id),
    trigger: text("trigger").$type<ReviewTrigger>().notNull(),
    /** `pending` while the model is working, then `done`, or `failed` when no valid answer came back. */
    state: text("state").$type<ReviewState>().notNull(),
    verdict: text("verdict").$type<ReviewVerdict>(),
    confidence: text("confidence").$type<ReviewConfidence>(),
    /** For the maintainer only. */
    reasons: text("reasons", { mode: "json" }).$type<string[]>(),
    /** For the sender, shown as an automated first read. */
    reply: text("reply"),
    /** For the maintainer only. */
    concerns: text("concerns", { mode: "json" }).$type<string[]>(),
    /** Additions: the document that already covers it. */
    duplicateOf: text("duplicate_of"),
    /** Additions: the model's reading of what the proposal is. */
    suggested: text("suggested", { mode: "json" }).$type<AdditionSuggestion>(),
    /** Disputes: the change the model recommends. */
    change: text("change", { mode: "json" }).$type<DisputeChange>(),
    /** Outcomes: what a maintainer may want to follow up. */
    followUps: text("follow_ups", { mode: "json" }).$type<OutcomeFollowUp[]>(),
    model: text("model").notNull(),
    promptVersion: text("prompt_version").notNull(),
    /** Model calls made: two when the first answer did not pass the checks. */
    attempts: integer("attempts").notNull().default(0),
    /** Why the review failed. */
    error: text("error"),
    /** The last answer that failed the checks, for the maintainer to look at. Never shown to the sender. */
    rawOutput: text("raw_output"),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    completedAt: integer("completed_at", { mode: "timestamp" }),
  },
  (table) => [
    // One automated review per report and prompt version, however often the message is delivered.
    uniqueIndex("reviews_auto_idx").on(table.reportId, table.promptVersion).where(sql`"trigger" = 'auto'`),
    index("reviews_report_idx").on(table.reportId, table.createdAt),
    index("reviews_created_idx").on(table.createdAt),
  ],
);

export type DocRow = typeof docs.$inferSelect;
export type LinkRow = typeof links.$inferSelect;
export type ReportRow = typeof reports.$inferSelect;
export type ReviewRow = typeof reviews.$inferSelect;
