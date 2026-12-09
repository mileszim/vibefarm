import { index, integer, primaryKey, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import type { Kind, Level, Need, Report, ReportStatus, ReportType, Scale, Source, Status } from "@vibefarm/knowledge";

/**
 * Two groups of tables.
 *
 * `docs` and `links` are a read model. The Markdown files under `content/` are
 * the source of truth; `pnpm db:setup` rebuilds these tables from them and the
 * website never writes to them.
 *
 * `reports` is the inbox: what agents and people send back. The website only
 * ever inserts into it. Nothing in it is published.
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
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    resolvedAt: integer("resolved_at", { mode: "timestamp" }),
  },
  (table) => [
    uniqueIndex("reports_fingerprint_idx").on(table.fingerprint),
    index("reports_status_idx").on(table.status, table.createdAt),
    index("reports_doc_idx").on(table.docId),
  ],
);

export type DocRow = typeof docs.$inferSelect;
export type LinkRow = typeof links.$inferSelect;
export type ReportRow = typeof reports.$inferSelect;
