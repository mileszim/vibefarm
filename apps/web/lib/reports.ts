import { env } from "cloudflare:workers";

export function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return Response.json(body, { status, headers: { "cache-control": "no-store", ...headers } });
}

/** True when this sender may submit another report right now. */
export async function withinRateLimit(request: Request): Promise<boolean> {
  const key = request.headers.get("cf-connecting-ip") ?? "local";
  const { success } = await env.REPORT_LIMIT.limit({ key });
  return success;
}
