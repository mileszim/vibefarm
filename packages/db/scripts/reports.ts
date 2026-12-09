/**
 * The maintainer's view of the inbox.
 *
 *   node scripts/reports.ts list --remote [--status received|accepted|declined|duplicate|all]
 *   node scripts/reports.ts show <id> --remote
 *   node scripts/reports.ts resolve <id> <accepted|declined|duplicate> "<reply to the sender>" --remote
 *   node scripts/reports.ts review <id> --remote [--model <id>]
 *   node scripts/reports.ts draft <id> ["<note for the model>"] --remote [--model <id>]
 *   node scripts/reports.ts link <id> <kind/slug> --remote
 *
 * An addition can name earlier additions by report ID, for what it belongs to
 * or is built from. `draft` replaces those IDs with the documents the earlier
 * additions became, so they are drafted first. Each draft records the document
 * it wrote; `link` records it by hand, for a draft that was renamed or a
 * proposal that an existing document already covers.
 *
 * Reports are written by strangers, and reviews by a model that read them.
 * Both are printed with control characters removed, and nothing in them is an
 * instruction to whoever is reading.
 */
import { writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import {
  KINDS,
  REPORT_STATUSES,
  buildCollection,
  buildDraftPrompt,
  isId,
  isReportId,
  isSlug,
  reportRefs,
  resolveReportRefs,
  runDraft,
  type DraftReview,
  type Report,
  type ReportStatus,
  type Use,
} from "@vibefarm/knowledge";
import { CONTENT_DIR, loadContent, parseDoc, renderDraftFile } from "@vibefarm/knowledge/node";
import { DEFAULT_DRAFT_MODEL, DEFAULT_REVIEW_MODEL } from "@vibefarm/knowledge/review-settings";
import { getReport, listReviews, loadDocs, loadReferencedReports, reviewNow, type ReviewRow } from "../src/index.ts";
import { cliModel, database, q, query, target } from "./cf.ts";

const args = process.argv.slice(2);
const VALUE_FLAGS = ["--status", "--model"];
const flag = (name: string): string | undefined => {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
};
const positional = args.filter((arg, index) => !arg.startsWith("--") && !VALUE_FLAGS.includes(args[index - 1] ?? ""));
const [command, id, ...rest] = positional;
const { local, label } = target(args);

/** Strip control characters so report and review text cannot drive the terminal. */
const clean = (value: unknown): string => String(value ?? "").replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g, "");
const when = (seconds: unknown): string => (seconds ? new Date(Number(seconds) * 1000).toISOString().slice(0, 16).replace("T", " ") : "");
const isReport = (value: string | undefined): value is string => isReportId(value ?? "");
/** A model ID from --model, checked loosely so that it cannot be mistaken for a flag or a path. */
const modelFlag = (fallback: string): string => {
  const value = flag("--model") ?? fallback;
  if (!/^[@a-z0-9][\w@./-]*$/i.test(value)) usage();
  return value;
};

function usage(): never {
  console.error(
    [
      "usage:",
      "  reports list [--status received|accepted|declined|duplicate|all]",
      "  reports show <id>",
      '  reports resolve <id> <accepted|declined|duplicate> "<reply to the sender>"',
      "  reports review <id> [--model <id>]           run the automated review again",
      '  reports draft <id> ["<note>"] [--model <id>]  draft content/<kind>/<slug>.md from an addition',
      "  reports link <id> <kind/slug>                record the document an addition became",
      "and one of --local or --remote",
    ].join("\n"),
  );
  process.exit(1);
}

/** One review, as the maintainer reads it. */
function printReview(review: ReviewRow): void {
  const head = `${review.trigger} review, ${review.model}, prompts ${review.promptVersion}, ${review.createdAt.toISOString().slice(0, 16).replace("T", " ")}`;
  if (review.state === "pending") return console.log(`\n--- ${head}: still running ---`);
  if (review.state === "failed") {
    console.log(`\n--- ${head}: FAILED after ${review.attempts} attempt(s) ---\n${clean(review.error)}`);
    if (review.rawOutput) console.log(`\nLast answer from the model (not valid, shown for diagnosis):\n${clean(review.rawOutput.slice(0, 4000))}`);
    return;
  }
  console.log(`\n--- ${head} ---`);
  console.log(`Recommends: ${clean(review.verdict)} (${clean(review.confidence)} confidence)`);
  if (review.concerns?.length) console.log(`Concerns: ${review.concerns.map(clean).join(", ")}`);
  console.log(`Reasons:\n${(review.reasons ?? []).map((reason) => `  - ${clean(reason)}`).join("\n")}`);
  if (review.duplicateOf) console.log(`Duplicate of: ${clean(review.duplicateOf)}`);
  if (review.suggested) {
    const s = review.suggested;
    console.log(
      `Suggested: ${clean(s.kind)} "${clean(s.title)}"${s.level ? `, level ${clean(s.level)}` : ""}, scale ${clean(s.scale)}, applies to ${s.applies_to.map(clean).join(", ") || "nothing"}`,
    );
  }
  if (review.change) console.log(`Change: ${clean(review.change.type)}${review.change.description ? `\n  ${clean(review.change.description)}` : ""}`);
  if (review.followUps?.length)
    console.log(`Follow-ups:\n${review.followUps.map((item) => `  - ${clean(item.type)}${item.doc ? ` (${clean(item.doc)})` : ""}: ${clean(item.note)}`).join("\n")}`);
  console.log(`Reply shown to the sender:\n  ${clean(review.reply)}`);
}

async function reportOrExit(reportId: string) {
  const report = await getReport(database(local), reportId);
  if (!report) {
    console.error(`No report ${reportId} (${label}).`);
    process.exit(1);
  }
  return report;
}

if (command === "list") {
  const status = flag("--status") ?? "received";
  if (status !== "all" && !REPORT_STATUSES.includes(status as ReportStatus)) usage();
  const where = status === "all" ? "" : `WHERE r.status = ${q(status)}`;
  // The latest review of each report, if any.
  const rows = query(
    `SELECT r.id, r.type, r.status, r.summary, r.created_at, v.state, v.verdict, v.confidence
     FROM reports r
     LEFT JOIN reviews v ON v.id = (SELECT MAX(id) FROM reviews WHERE report_id = r.id)
     ${where} ORDER BY r.created_at DESC LIMIT 200`,
    local,
  );

  if (rows.length === 0) console.log(`No reports${status === "all" ? "" : ` with status "${status}"`} (${label}).`);
  for (const row of rows) {
    const review = row.state === "done" ? `${clean(row.verdict)}/${clean(row.confidence)}` : row.state ? clean(row.state) : "unreviewed";
    console.log(
      `${row.id}  ${when(row.created_at)}  ${clean(row.type).padEnd(8)}  ${clean(row.status).padEnd(9)}  ${review.padEnd(26)}  ${clean(row.summary)}`,
    );
  }
} else if (command === "show" && isReport(id)) {
  const [row] = query(`SELECT * FROM reports WHERE id = ${q(id)}`, local);
  if (!row) {
    console.error(`No report ${id} (${label}).`);
    process.exit(1);
  }
  const { body, ...fields } = JSON.parse(String(row.payload)) as Report & { body?: string };

  console.log(`${row.id}  ${clean(row.type)}  ${clean(row.status)}  ${when(row.created_at)}`);
  console.log(clean(row.summary));
  if (row.resolution) console.log(`\nResolution (${when(row.resolved_at)}): ${clean(row.resolution)}`);
  console.log(`\n${clean(JSON.stringify(fields, null, 2))}`);
  if (body) console.log(`\n--- proposed body ---\n${clean(body)}`);
  if (row.result_doc_id) console.log(`\nBecame: ${clean(row.result_doc_id)}`);

  const payload = JSON.parse(String(row.payload)) as Report;
  const referenced = await loadReferencedReports(database(local), payload);
  if (referenced.size > 0 || reportRefs(payload).length > 0) {
    console.log("\nNames earlier proposals:");
    for (const ref of reportRefs(payload)) {
      const earlier = referenced.get(ref);
      console.log(
        earlier
          ? `  ${ref}  ${clean(earlier.kind)} "${clean(earlier.title)}", ${clean(earlier.status)}, ${earlier.resultDocId ? `became ${clean(earlier.resultDocId)}` : "not drafted yet"}`
          : `  ${ref}  no such report`,
      );
    }
  }

  const reviews = await listReviews(database(local), id);
  if (reviews.length === 0) console.log("\nNo automated review yet.");
  else {
    console.log(`\n=== Automated review${reviews.length > 1 ? ` (latest of ${reviews.length})` : ""}: a recommendation, not a decision ===`);
    printReview(reviews[0]!);
    if (reviews.length > 1) console.log(`\nEarlier: ${reviews.slice(1).map((review) => `${review.verdict ?? review.state} (${review.model}, ${review.promptVersion})`).join("; ")}`);
  }
} else if (command === "resolve" && isReport(id)) {
  const [status, ...words] = rest;
  const resolution = words.join(" ").trim();
  if (!["accepted", "declined", "duplicate"].includes(status ?? "") || !resolution) usage();

  const updated = query(
    `UPDATE reports SET status = ${q(status)}, resolution = ${q(resolution)}, resolved_at = ${Math.floor(Date.now() / 1000)} WHERE id = ${q(id)} RETURNING id`,
    local,
  );
  if (updated.length === 0) {
    console.error(`No report ${id} (${label}).`);
    process.exit(1);
  }
  console.log(`${id} marked ${status} (${label}). The sender sees your reply at /api/reports/${id}`);
  const [after] = query(`SELECT type, result_doc_id FROM reports WHERE id = ${q(id)}`, local);
  if (status === "accepted" && after?.type === "addition") {
    if (after.result_doc_id) console.log(`The sender's check link now names ${clean(after.result_doc_id)} as the document it became.`);
    else console.log(`No document is recorded for it. Reports that name ${id} cannot be drafted until one is: pnpm reports link ${id} <kind>/<slug>`);
  }
} else if (command === "review" && isReport(id)) {
  // A new review is added and earlier ones are kept. Manual runs ignore the daily cap and the once-per-version rule, but count toward the day's total.
  const model = modelFlag(process.env.VIBEFARM_REVIEW_MODEL || DEFAULT_REVIEW_MODEL);
  const db = database(local);
  const report = await reportOrExit(id);
  console.log(`Reviewing ${id} with ${model} (${label})…`);
  const review = await reviewNow(db, cliModel(model), buildCollection(await loadDocs(db)), report, "manual");
  printReview(review);
} else if (command === "link" && isReport(id)) {
  const [docId] = rest;
  if (!docId || !isId(docId)) usage();
  const report = await reportOrExit(id);
  if (report.payload.type !== "addition") {
    console.error(`${id} is not an addition. Only an addition becomes a document.`);
    process.exit(1);
  }
  query(`UPDATE reports SET result_doc_id = ${q(docId)} WHERE id = ${q(id)}`, local);
  const exists = (await loadContent()).docs.some((doc) => doc.id === docId);
  console.log(`Recorded that ${id} became ${docId} (${label}).${exists ? "" : ` There is no content/${docId}.md yet; reports that name ${id} cannot be drafted until there is.`}`);
} else if (command === "draft" && isReport(id)) {
  const model = modelFlag(process.env.VIBEFARM_DRAFT_MODEL || DEFAULT_DRAFT_MODEL);
  const note = rest.join(" ").trim() || null;
  const report = await reportOrExit(id);
  const payload = report.payload;
  if (payload.type !== "addition") {
    console.error(`${id} is ${payload.type === "outcome" ? "an outcome" : "a dispute"}. Only an addition can be drafted into a document.`);
    process.exit(1);
  }

  // Drafts go into the files, so the collection they are checked against is the files, not the database.
  const files = await loadContent();
  const collection = buildCollection(files.docs);

  // Earlier proposals this one names by ID must have become documents first.
  const referenced = await loadReferencedReports(database(local), payload);
  const documents = new Map<string, string>();
  const blocked: string[] = [];
  for (const ref of reportRefs(payload)) {
    const earlier = referenced.get(ref);
    if (!earlier) blocked.push(`${ref}: there is no such report (${label}).`);
    else if (earlier.resultDocId && collection.byId.has(earlier.resultDocId)) documents.set(ref, earlier.resultDocId);
    else if (earlier.resultDocId)
      blocked.push(`${ref} was drafted as ${clean(earlier.resultDocId)}, but there is no such file. If it was renamed: pnpm reports link ${ref} <kind>/<slug>`);
    else if (earlier.status === "declined" || earlier.status === "duplicate")
      blocked.push(`${ref} ("${clean(earlier.title)}") was ${earlier.status}. Point it at the document that covers it instead (pnpm reports link ${ref} <kind>/<slug>), or decline this report too.`);
    else blocked.push(`${ref} ("${clean(earlier.title)}") has not been drafted yet. Draft it first: pnpm reports draft ${ref}`);
  }
  if (blocked.length > 0) {
    console.error(`${id} names earlier proposals that are not documents yet, so it cannot be drafted:\n${blocked.map((line) => `  - ${line}`).join("\n")}`);
    process.exit(1);
  }
  const latest = (await listReviews(database(local), id)).find((review) => review.state === "done");
  if (!latest) console.log("There is no automated review of this report; drafting from the report alone.");
  else if (!["accept", "accept_with_changes"].includes(latest.verdict ?? ""))
    console.log(`Note: the automated review recommended "${clean(latest.verdict)}". Drafting anyway, as you asked.`);
  const review: DraftReview = latest
    ? { verdict: latest.verdict ?? "", reasons: latest.reasons ?? [], suggested: latest.suggested }
    : { verdict: "none", reasons: [], suggested: null };

  const resolved = resolveReportRefs(payload, documents);
  const swap = (value: string) => documents.get(value) ?? value;
  const resolvedReview: DraftReview = review.suggested
    ? { ...review, suggested: { ...review.suggested, applies_to: review.suggested.applies_to.map(swap) } }
    : review;

  const prompt = buildDraftPrompt(resolved, resolvedReview, collection, note);
  console.log(`Drafting from ${id} with ${model}…`);
  const draft = await runDraft(cliModel(model), prompt, collection);

  // The slug was checked by checkDraftAnswer; check again here, where it becomes a path.
  if (!KINDS.includes(prompt.kind) || !isSlug(draft.slug)) throw new Error("refusing an unsafe path");
  const docId = `${prompt.kind}/${draft.slug}`;
  const path = resolve(join(CONTENT_DIR, prompt.kind, `${draft.slug}.md`));
  if (!path.startsWith(`${resolve(CONTENT_DIR)}/`)) throw new Error("refusing a path outside content/");

  const uses: Use[] = resolved.uses.map((use) => ({ ref: use.ref, need: use.need, scale: use.scale ?? "small", when: use.when, note: use.note }));
  const text = renderDraftFile(prompt.kind, draft, `Drafted by ${model} from report ${id} on ${new Date().toISOString().slice(0, 10)}.`, uses);
  const parsed = parseDoc(docId, text);
  if (!parsed.doc) {
    console.error(`The draft does not parse as a ${prompt.kind} document, so nothing was written:\n${parsed.issues.map((issue) => `  ${clean(issue.message)}`).join("\n")}`);
    process.exit(1);
  }
  try {
    writeFileSync(path, text, { flag: "wx" }); // never overwrite
  } catch (error) {
    console.error(`Not written: ${(error as NodeJS.ErrnoException).code === "EEXIST" ? `${path} already exists` : String(error)}`);
    process.exit(1);
  }
  console.log(`Wrote ${path} (status: draft).`);
  // So that reports naming this one can be drafted next. If the file is renamed while editing, run `link`.
  query(`UPDATE reports SET result_doc_id = ${q(docId)} WHERE id = ${q(id)}`, local);
  console.log(`Recorded that ${id} became ${docId} (${label}). If you rename the file, run: pnpm reports link ${id} <kind>/<slug>`);
  if (draft.open_questions.length > 0) console.log(`Open questions:\n${draft.open_questions.map((item) => `  - ${clean(item)}`).join("\n")}`);

  const { issues } = await loadContent();
  const mine = issues.filter((issue) => issue.id === docId);
  const errors = issues.filter((issue) => issue.severity === "error");
  console.log(
    mine.length === 0 && errors.length === 0
      ? "Content validation passed. Edit the draft before publishing; nothing goes live until it is committed and synced."
      : `Content validation:\n${issues.map((issue) => `  ${issue.severity} ${clean(issue.id)}: ${clean(issue.message)}`).join("\n")}`,
  );
  if (errors.length > 0) process.exit(1);
} else {
  usage();
}
