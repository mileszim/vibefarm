import { and, asc, count, desc, eq, gte, sql } from "drizzle-orm";
import {
  REVIEW_PROMPT_VERSION,
  SIMILAR_DOCUMENTS,
  runReview,
  similarityQuery,
  type Collection,
  type Report,
  type ReviewModel,
  type ReviewOutcome,
} from "@vibefarm/knowledge";
import { getReport, loadReferencedReports, searchDocs, type Database } from "./index.ts";
import { reports, reviews, type ReportRow, type ReviewRow, type ReviewTrigger } from "./schema.ts";

/**
 * Storing and scheduling the automated first read of reports. The review
 * itself (prompts, model call, checks) is in @vibefarm/knowledge.
 *
 * Both apps put `{ reportId }` on a queue after storing a new report. The MCP
 * Worker consumes it, one message at a time, and calls `processReviewMessage`.
 * Nothing here touches a report's status or resolution.
 */

export type ReviewMessage = { reportId: string };

/** A review that started this long ago and is still pending was abandoned by a Worker that stopped. */
const ABANDONED_AFTER_MS = 15 * 60 * 1000;
/** Reports older than this are not picked up by the sweep. */
const SWEEP_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

/** Queue a report for review. Never throws: a report that was not queued is found by the sweep. */
export async function queueReview(queue: { send(body: ReviewMessage): Promise<unknown> }, reportId: string): Promise<void> {
  try {
    await queue.send({ reportId });
  } catch (error) {
    console.error(`could not queue a review of ${reportId}: ${String(error)}`);
  }
}

/** The most recent finished review of a report: what the sender sees. */
export async function latestReview(db: Database, reportId: string): Promise<ReviewRow | null> {
  const rows = await db
    .select()
    .from(reviews)
    .where(and(eq(reviews.reportId, reportId), eq(reviews.state, "done")))
    .orderBy(desc(reviews.id))
    .limit(1);
  return rows[0] ?? null;
}

/** Every review of a report, newest first. Earlier reviews are kept when a report is reviewed again. */
export async function listReviews(db: Database, reportId: string): Promise<ReviewRow[]> {
  return db.select().from(reviews).where(eq(reviews.reportId, reportId)).orderBy(desc(reviews.id));
}

const startOfUtcDay = (now: Date): Date => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

/** Reviews started since midnight UTC, of any kind and in any state. This is what the daily cap counts. */
export async function reviewsStartedToday(db: Database, now = new Date()): Promise<number> {
  const [row] = await db.select({ value: count() }).from(reviews).where(gte(reviews.createdAt, startOfUtcDay(now)));
  return row?.value ?? 0;
}

/** For an addition, the IDs of the existing documents most like it, by full-text search on its title and summary. */
export async function findSimilar(db: Database, report: Report): Promise<string[]> {
  if (report.type !== "addition") return [];
  const hits = await searchDocs(db, similarityQuery(report), SIMILAR_DOCUMENTS + report.applies_to.length, "any");
  return hits.map((hit) => hit.id);
}

/** The columns a finished review fills in. */
function resultColumns(outcome: ReviewOutcome, now: Date) {
  const common = { model: outcome.model, promptVersion: outcome.promptVersion, attempts: outcome.attempts, completedAt: now };
  if (outcome.state === "failed")
    return { ...common, state: "failed" as const, error: outcome.error, rawOutput: outcome.rawOutput };
  const { result } = outcome;
  return {
    ...common,
    state: "done" as const,
    verdict: result.verdict,
    confidence: result.confidence,
    reasons: result.reasons,
    reply: result.reply,
    concerns: result.concerns,
    duplicateOf: result.duplicateOf,
    suggested: result.suggested,
    change: result.change,
    followUps: result.followUps,
    error: null,
    rawOutput: null,
  };
}

/**
 * Review a report now and store the result as a new row, keeping earlier
 * reviews. For maintainers: no daily cap and no once-per-version rule. Throws
 * if the model cannot be reached.
 */
export async function reviewNow(
  db: Database,
  model: ReviewModel,
  collection: Collection,
  report: ReportRow,
  trigger: ReviewTrigger = "manual",
): Promise<ReviewRow> {
  const createdAt = new Date();
  const outcome = await runReview(
    model,
    report.payload,
    collection,
    await findSimilar(db, report.payload),
    await loadReferencedReports(db, report.payload),
  );
  const [row] = await db
    .insert(reviews)
    .values({ reportId: report.id, trigger, createdAt, ...resultColumns(outcome, new Date()) })
    .returning();
  if (!row) throw new Error("the review was not stored");
  return row;
}

export type ReviewStep = { action: "ack"; note: string } | { action: "retry"; delaySeconds: number; note: string };

export type ReviewDeps = {
  db: Database;
  model: ReviewModel;
  collection: () => Promise<Collection>;
  dailyLimit: number;
  now?: Date;
};

/**
 * The queue consumer's work for one "review this report" message. Safe to run
 * more than once for the same report: at most one automated review is stored
 * per report and prompt version, enforced by a unique index.
 *
 * `attempt` counts deliveries of this message, from 1. When the model call
 * fails, the claim is released and the message retried with backoff; on the
 * last attempt the failure is recorded instead.
 */
export async function processReviewMessage(deps: ReviewDeps, reportId: string, attempt: number, maxAttempts: number): Promise<ReviewStep> {
  const { db, model } = deps;
  const now = deps.now ?? new Date();

  const report = await getReport(db, reportId);
  if (!report) return { action: "ack", note: "no such report" };

  const [existing] = await db
    .select()
    .from(reviews)
    .where(and(eq(reviews.reportId, reportId), eq(reviews.trigger, "auto"), eq(reviews.promptVersion, REVIEW_PROMPT_VERSION)))
    .limit(1);
  if (existing) {
    if (existing.state !== "pending") return { action: "ack", note: `already reviewed (${existing.state})` };
    if (now.getTime() - existing.createdAt.getTime() < ABANDONED_AFTER_MS)
      return { action: "retry", delaySeconds: 300, note: "a review is already in progress" };
    await db.delete(reviews).where(eq(reviews.id, existing.id));
  }

  if ((await reviewsStartedToday(db, now)) >= deps.dailyLimit)
    return { action: "ack", note: `daily limit of ${deps.dailyLimit} reached; the hourly sweep picks it up tomorrow` };

  const [claim] = await db
    .insert(reviews)
    .values({ reportId, trigger: "auto", state: "pending", model: model.id, promptVersion: REVIEW_PROMPT_VERSION, createdAt: now })
    .onConflictDoNothing()
    .returning({ id: reviews.id });
  if (!claim) return { action: "ack", note: "another delivery claimed it" };

  try {
    const collection = await deps.collection();
    const outcome = await runReview(
      model,
      report.payload,
      collection,
      await findSimilar(db, report.payload),
      await loadReferencedReports(db, report.payload),
    );
    await db.update(reviews).set(resultColumns(outcome, new Date())).where(eq(reviews.id, claim.id));
    return { action: "ack", note: outcome.state === "done" ? `${outcome.result.verdict} (${outcome.result.confidence})` : `failed: ${outcome.error}` };
  } catch (error) {
    const message = String((error as Error)?.message ?? error).slice(0, 1000);
    if (attempt < maxAttempts) {
      await db.delete(reviews).where(eq(reviews.id, claim.id));
      return { action: "retry", delaySeconds: Math.min(30 * 2 ** (attempt - 1), 900), note: `model call failed, will retry: ${message}` };
    }
    await db
      .update(reviews)
      .set({ state: "failed", error: `The model could not be reached after ${attempt} attempts: ${message}`, completedAt: new Date() })
      .where(eq(reviews.id, claim.id));
    return { action: "ack", note: `gave up: ${message}` };
  }
}

/**
 * Reports still in the inbox that have no automated review for the current
 * prompt version: never queued, queued while the daily cap was reached, or
 * received before the prompts changed. Oldest first.
 */
export async function findUnreviewed(db: Database, limit: number, now = new Date()): Promise<string[]> {
  if (limit <= 0) return [];
  const rows = await db
    .select({ id: reports.id })
    .from(reports)
    .where(
      and(
        eq(reports.status, "received"),
        gte(reports.createdAt, new Date(now.getTime() - SWEEP_WINDOW_MS)),
        sql`NOT EXISTS (SELECT 1 FROM ${reviews} WHERE ${reviews.reportId} = ${reports.id} AND ${reviews.trigger} = 'auto' AND ${reviews.promptVersion} = ${REVIEW_PROMPT_VERSION})`,
      ),
    )
    .orderBy(asc(reports.createdAt))
    .limit(limit);
  return rows.map((row) => row.id);
}

/** Queue what `findUnreviewed` finds, up to what is left of today's cap. Returns how many were queued. */
export async function sweepUnreviewed(
  db: Database,
  queue: { sendBatch(messages: { body: ReviewMessage }[]): Promise<unknown> },
  dailyLimit: number,
  now = new Date(),
): Promise<number> {
  const room = dailyLimit - (await reviewsStartedToday(db, now));
  const ids = await findUnreviewed(db, Math.min(room, 100), now);
  if (ids.length > 0) await queue.sendBatch(ids.map((reportId) => ({ body: { reportId } })));
  return ids.length;
}
