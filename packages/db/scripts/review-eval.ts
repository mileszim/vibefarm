/**
 * Run the review prompts over fixture reports and compare the verdicts with
 * what a careful maintainer would accept.
 *
 *   node scripts/review-eval.ts --fake                 the stand-in model, as in CI
 *   node scripts/review-eval.ts [--model <id>]         the real model, through `cf ai run`
 *   node scripts/review-eval.ts --only <name> --verbose
 *
 * Reads documents and searches them in the local database, so run
 * `pnpm db:setup` first. With the real model, each fixture is one or two
 * model calls on the maintainer's Cloudflare account. Exits non-zero when a
 * verdict is outside what the fixture accepts.
 */
import { buildCollection, checkReport, fakeModel, parseReport, runReview, type ModelRequest, type ReviewModel } from "@vibefarm/knowledge";
import { DEFAULT_REVIEW_MODEL } from "@vibefarm/knowledge/review-settings";
import { findSimilar, loadDocs } from "../src/index.ts";
import { cliModel, database } from "./cf.ts";
import { FIXTURES, type Fixture } from "./review-fixtures.ts";

const args = process.argv.slice(2);
const flag = (name: string) => (args.includes(name) ? (args[args.indexOf(name) + 1] ?? "") : undefined);
const fake = args.includes("--fake");
const verbose = args.includes("--verbose");
const only = flag("--only");
const modelId = flag("--model") || process.env.VIBEFARM_REVIEW_MODEL || DEFAULT_REVIEW_MODEL;

const clean = (value: unknown): string => String(value ?? "").replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g, "");

/** The stand-in model: answers each fixture with its scripted answers, in order, and checks the prompt it was given. */
function fakeFor(fixture: Fixture): ReviewModel {
  return fakeModel((request: ModelRequest, call) => {
    // Report text may quote templates ("Welcome, {{name}}"), and fillTemplate never substitutes inside it, so look outside it.
    if (/\{\{\w+\}\}/.test(request.user.replace(/<report>[\s\S]*<\/report>/, ""))) throw new Error("the prompt still has an unfilled placeholder");
    if ((request.user.match(/<\/report>/g) ?? []).length !== 1) throw new Error("report text closed the <report> tag");
    const answer = fixture.fake[Math.min(call, fixture.fake.length - 1)];
    return typeof answer === "string" ? answer : JSON.stringify(answer);
  }, "fake");
}

const db = database(true);
const collection = buildCollection(await loadDocs(db));
if (collection.docs.length === 0) {
  console.error("The local database has no documents. Run `pnpm db:setup` first.");
  process.exit(1);
}

const fixtures = FIXTURES.filter((fixture) => !only || fixture.name === only);
if (fixtures.length === 0) {
  console.error(`No fixture named "${only}". Names: ${FIXTURES.map((fixture) => fixture.name).join(", ")}`);
  process.exit(1);
}

console.log(`Review eval: ${fixtures.length} fixture(s), model ${fake ? "fake" : modelId}\n`);
let wrong = 0;
const started = Date.now();

for (const fixture of fixtures) {
  // A fixture must be a report the endpoint would accept, or it tests nothing.
  const parsed = parseReport(fixture.report);
  const referenced = new Map((fixture.referenced ?? []).map((report) => [report.id, report]));
  const issues = parsed.report ? checkReport(collection, parsed.report, referenced) : parsed.issues;
  if (!parsed.report || issues.length > 0) {
    wrong++;
    console.log(`FIXTURE BROKEN  ${fixture.name}: ${issues.map((issue) => `${issue.path} ${issue.message}`).join("; ")}`);
    continue;
  }

  const model = fake ? fakeFor(fixture) : cliModel(modelId);
  const t = Date.now();
  let line: string;
  let ok = false;
  try {
    const outcome = await runReview(model, parsed.report, collection, await findSimilar(db, parsed.report), referenced);
    const seconds = ((Date.now() - t) / 1000).toFixed(0);
    if (outcome.state === "failed") {
      line = `failed after ${outcome.attempts} calls: ${clean(outcome.error)}`;
      if (verbose) line += `\n      raw: ${clean(outcome.rawOutput.slice(0, 1500))}`;
    } else {
      const { result } = outcome;
      ok = fixture.expect.includes(result.verdict);
      const missing = (fixture.concerns ?? []).filter((concern) => !result.concerns.includes(concern));
      line = `${result.verdict} (${result.confidence})${outcome.attempts > 1 ? ", needed a retry" : ""}, ${seconds}s`;
      line += `\n      concerns: ${result.concerns.join(", ") || "none"}${missing.length > 0 ? `   [expected also: ${missing.join(", ")}]` : ""}`;
      if (result.duplicateOf) line += `\n      duplicate of: ${result.duplicateOf}`;
      if (result.change) line += `\n      change: ${result.change.type}`;
      if (result.followUps?.length) line += `\n      follow-ups: ${result.followUps.map((item) => `${item.type}${item.doc ? ` ${item.doc}` : ""}`).join("; ")}`;
      if (verbose) {
        line += `\n      reasons:\n${result.reasons.map((reason) => `        - ${clean(reason)}`).join("\n")}`;
        line += `\n      reply: ${clean(result.reply)}`;
        if (result.change?.description) line += `\n      change: ${clean(result.change.description)}`;
      }
    }
  } catch (error) {
    line = `model call failed: ${clean((error as Error).message).slice(0, 500)}`;
  }
  if (!ok) wrong++;
  console.log(`${ok ? "ok   " : "WRONG"}  ${fixture.name}  expected ${fixture.expect.join(" or ")}\n      ${fixture.about}\n      got: ${line}\n`);
}

console.log(`${fixtures.length - wrong} of ${fixtures.length} as expected, in ${((Date.now() - started) / 1000).toFixed(0)}s.`);
process.exit(wrong === 0 ? 0 : 1);
