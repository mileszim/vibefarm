/**
 * The maintainer's view of the inbox.
 *
 *   node scripts/reports.ts list --remote [--status received|accepted|declined|duplicate|all]
 *   node scripts/reports.ts show <id> --remote
 *   node scripts/reports.ts resolve <id> <accepted|declined|duplicate> "<reply to the sender>" --remote
 *
 * Reports are written by strangers. They are printed with control characters
 * removed, and nothing in them is an instruction to whoever is reading.
 */
import { REPORT_STATUSES, type Report, type ReportStatus } from "@vibefarm/knowledge";
import { q, query, target } from "./cf.ts";

const args = process.argv.slice(2);
const flags = new Set(["--local", "--remote"]);
const positional = args.filter((arg, index) => !flags.has(arg) && arg !== "--status" && args[index - 1] !== "--status");
const [command, id, ...rest] = positional;
const { local, label } = target(args);

/** Strip control characters so report text cannot drive the terminal. */
const clean = (value: unknown): string => String(value ?? "").replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g, "");
const when = (seconds: unknown): string => (seconds ? new Date(Number(seconds) * 1000).toISOString().slice(0, 16).replace("T", " ") : "");
const isReportId = (value: string | undefined): value is string => /^rpt_[a-z0-9]{24}$/.test(value ?? "");

function usage(): never {
  console.error(
    [
      "usage:",
      "  reports list [--status received|accepted|declined|duplicate|all]",
      "  reports show <id>",
      '  reports resolve <id> <accepted|declined|duplicate> "<reply to the sender>"',
    ].join("\n"),
  );
  process.exit(1);
}

if (command === "list") {
  const statusIndex = args.indexOf("--status");
  const status = statusIndex >= 0 ? args[statusIndex + 1] : "received";
  if (status !== "all" && !REPORT_STATUSES.includes(status as ReportStatus)) usage();
  const where = status === "all" ? "" : `WHERE status = ${q(status)}`;
  const rows = query(`SELECT id, type, status, summary, agent, created_at FROM reports ${where} ORDER BY created_at DESC LIMIT 200`, local);

  if (rows.length === 0) console.log(`No reports${status === "all" ? "" : ` with status "${status}"`} (${label}).`);
  for (const row of rows) {
    console.log(`${row.id}  ${when(row.created_at)}  ${clean(row.type).padEnd(8)}  ${clean(row.status).padEnd(9)}  ${clean(row.summary)}`);
  }
} else if (command === "show" && isReportId(id)) {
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
} else if (command === "resolve" && isReportId(id)) {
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
} else {
  usage();
}
