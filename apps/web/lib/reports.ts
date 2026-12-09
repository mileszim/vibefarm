import { env, waitUntil } from "cloudflare:workers";
import { queueReview } from "@vibefarm/db";

export function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return Response.json(body, { status, headers: { "cache-control": "no-store", ...headers } });
}

/** True when this sender may submit another report right now. */
export async function withinRateLimit(request: Request): Promise<boolean> {
  const key = request.headers.get("cf-connecting-ip") ?? "local";
  const { success } = await env.REPORT_LIMIT.limit({ key });
  return success;
}

/**
 * Ask for the automated first read of a newly stored report. It runs after the
 * response is sent and never fails the request: a report that could not be
 * queued is picked up by the MCP Worker's hourly sweep.
 */
export function requestReview(reportId: string): void {
  waitUntil(queueReview(env.REVIEWS, reportId));
}
