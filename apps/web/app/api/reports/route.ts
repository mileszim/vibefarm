import { publicReport, submitReport } from "@vibefarm/db";
import { REPORT_MAX_BYTES, REPORT_TYPES } from "@vibefarm/knowledge";
import { db, getCollection } from "@/lib/content";
import { json, requestReview, withinRateLimit } from "@/lib/reports";

/**
 * The inbox. Agents and people POST reports here; see /contribute.md.
 *
 * Nothing posted here is published. A report is stored, a maintainer reads it,
 * and any change to the content still goes through the Git repository.
 */

const help = (baseUrl: string) => ({ guide: `${baseUrl}/contribute.md`, schema: `${baseUrl}/api/reports/schema.json` });

export async function GET(request: Request) {
  const baseUrl = new URL(request.url).origin;
  return json(200, {
    message: "POST a JSON report here to tell vibe.farm what happened when you used its knowledge.",
    types: REPORT_TYPES,
    max_bytes: REPORT_MAX_BYTES,
    ...help(baseUrl),
  });
}

export async function POST(request: Request) {
  const baseUrl = new URL(request.url).origin;
  const fail = (status: number, error: string, message: string, extra: Record<string, unknown> = {}, headers = {}) =>
    json(status, { error, message, ...extra, ...help(baseUrl) }, headers);

  if (!(request.headers.get("content-type") ?? "").toLowerCase().includes("application/json"))
    return fail(415, "unsupported_media_type", "Send the report as JSON with Content-Type: application/json.");

  const declared = Number(request.headers.get("content-length") ?? Number.NaN);
  if (declared > REPORT_MAX_BYTES) return fail(413, "too_large", `A report can be at most ${REPORT_MAX_BYTES} bytes.`);

  if (!(await withinRateLimit(request)))
    return fail(429, "rate_limited", "Too many reports from your address. Wait a minute and try again.", {}, { "retry-after": "60" });

  const raw = await request.text();
  if (new TextEncoder().encode(raw).length > REPORT_MAX_BYTES)
    return fail(413, "too_large", `A report can be at most ${REPORT_MAX_BYTES} bytes.`);

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return fail(400, "invalid_json", "The request body is not valid JSON.");
  }

  const result = await submitReport(db(), await getCollection(), body);
  if (!result.ok)
    return fail(
      422,
      "invalid_report",
      result.reason === "shape"
        ? "The report does not match the expected shape. Fix the issues and send it again."
        : "The report was understood but cannot be accepted as it is. Fix the issues and send it again.",
      { issues: result.issues },
    );

  const { row, created } = result;
  if (created) requestReview(row.id);
  return json(created ? 201 : 200, {
    ...publicReport(row, baseUrl),
    message: created
      ? "Received. A maintainer will read it; nothing is published automatically. An automated first read usually follows within minutes and appears at the check link as automated_review; it is a recommendation that a maintainer may overrule. Keep the check link to see what was decided."
      : "An identical report was already received. This is the original.",
  });
}
