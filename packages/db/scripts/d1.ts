/**
 * Apply migrations to D1, or rebuild its contents from `content/`.
 *
 *   node scripts/d1.ts migrate --local
 *   node scripts/d1.ts sync --local
 *   node scripts/d1.ts sync --remote
 *
 * Runs the `cf` CLI from apps/web, so it uses that project's Cloudflare
 * account and its local development state.
 */
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadContent } from "@vibefarm/knowledge/node";
import { cf as runCf, migrationsDir, q, target } from "./cf.ts";

const STATEMENTS_PER_BATCH = 40;

const [command, ...rest] = process.argv.slice(2);
if (!["migrate", "sync"].includes(command ?? "")) {
  console.error("usage: d1.ts <migrate|sync> <--local|--remote>");
  process.exit(1);
}

const { local, database } = target(rest);
const cf = (args: string[]) => runCf(args, local);

if (command === "migrate") {
  cf(["d1", "migrations", "apply", database, "--dir", migrationsDir]);
  console.log(`migrations applied (${local ? "local" : "remote"})`);
} else {
  const { docs, issues } = await loadContent();
  const errors = issues.filter((issue) => issue.severity === "error");
  if (errors.length > 0) {
    for (const issue of errors) console.error(`error  ${issue.id}: ${issue.message}`);
    console.error("Content has errors; nothing was synced.");
    process.exit(1);
  }

  // Every row is stamped with this run's ID. Upserts go first, in batches; the
  // last batch removes whatever an earlier run wrote that this one did not.
  const syncId = randomUUID();
  const statements: string[] = [];

  for (const doc of docs) {
    statements.push(
      `INSERT OR REPLACE INTO docs (id, kind, slug, title, summary, status, level, scale, when_condition, tags, sources, body, sync_id) VALUES (${[
        doc.id,
        doc.kind,
        doc.slug,
        doc.title,
        doc.summary,
        doc.status,
        doc.level,
        doc.scale,
        doc.when,
        JSON.stringify(doc.tags),
        JSON.stringify(doc.sources),
        doc.body,
        syncId,
      ]
        .map(q)
        .join(", ")})`,
    );
    doc.uses.forEach((use, position) =>
      statements.push(
        `INSERT OR REPLACE INTO links (from_id, to_id, rel, position, need, scale, when_condition, note, sync_id) VALUES (${[doc.id, use.ref, "uses", position, use.need, use.scale, use.when, use.note, syncId].map(q).join(", ")})`,
      ),
    );
    doc.appliesTo.forEach((ref, position) =>
      statements.push(
        `INSERT OR REPLACE INTO links (from_id, to_id, rel, position, sync_id) VALUES (${[doc.id, ref, "applies_to", position, syncId].map(q).join(", ")})`,
      ),
    );
  }

  const batches: string[][] = [];
  for (let i = 0; i < statements.length; i += STATEMENTS_PER_BATCH) batches.push(statements.slice(i, i + STATEMENTS_PER_BATCH));
  batches.push([
    `DELETE FROM docs WHERE sync_id != ${q(syncId)}`,
    `DELETE FROM links WHERE sync_id != ${q(syncId)}`,
    `DELETE FROM docs_fts`,
    `INSERT INTO docs_fts (id, title, summary, body) SELECT id, title, summary, body FROM docs`,
  ]);

  const scratch = mkdtempSync(join(tmpdir(), "vibefarm-sync-"));
  try {
    batches.forEach((batch, index) => {
      const file = join(scratch, `batch-${index}.json`);
      writeFileSync(file, JSON.stringify(batch.map((statement) => ({ sql: statement }))));
      cf(["d1", "raw", database, "--batch", `@${file}`]);
    });
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
  console.log(`synced ${docs.length} documents (${local ? "local" : "remote"})`);
}
