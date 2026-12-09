import { createMcpHandler } from "agents/mcp/server";
import { createDb, loadDocs, processReviewMessage, sweepUnreviewed, type ReviewMessage } from "@vibefarm/db";
import { DESCRIPTION, SITE_NAME, buildCollection, workersAiModel } from "@vibefarm/knowledge";
import { createServer } from "./server.ts";

/**
 * The vibe.farm MCP server: the same knowledge as the website, and the same
 * inbox for reports, offered as tools.
 *
 * It is stateless. Every request builds a fresh server, reads from D1, and
 * answers. There are no accounts and no sessions.
 *
 * It also does the automated first read of reports: it consumes the review
 * queue that both apps send to, and once an hour queues any report that was
 * missed. See packages/db/src/reviews.ts.
 */

/** A whole number from a text binding, or 0 when it is not one, so a bad setting stops reviews rather than removing the cap. */
const count = (value: string): number => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
};
const dailyLimit = (env: Env): number => count(env.REVIEW_DAILY_LIMIT);

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === "/mcp") {
      const sender = request.headers.get("cf-connecting-ip") ?? "local";
      const handler = createMcpHandler(() => createServer(env, sender, ctx), {
        route: "/mcp",
        allowedHostnames: ["mcp.vibe.farm", "localhost", "127.0.0.1"],
        // Browser pages on other sites may not drive this server from a visitor's address.
        allowedOriginHostnames: ["vibe.farm", "mcp.vibe.farm", "localhost", "127.0.0.1"],
      });
      return handler(request, env, ctx);
    }

    if (url.pathname === "/") {
      return new Response(
        `${SITE_NAME} MCP server\n\n${DESCRIPTION}\n\nConnect an MCP client to ${url.origin}/mcp (Streamable HTTP, no account needed).\nThe same content as plain Markdown: ${env.SITE_URL}/llms.txt\n`,
        { headers: { "content-type": "text/plain; charset=utf-8" } },
      );
    }

    return new Response("Not found\n", { status: 404 });
  },

  /** The automated first read: one report per message. */
  async queue(batch, env) {
    const db = createDb(env.DB);
    let collection: ReturnType<typeof loadCollection> | undefined;
    const loadCollection = () => loadDocs(db).then(buildCollection);
    const deps = {
      db,
      model: workersAiModel(env.AI, env.REVIEW_MODEL, env.AI_GATEWAY || undefined),
      collection: () => (collection ??= loadCollection()),
      dailyLimit: dailyLimit(env),
    };

    for (const message of (batch as MessageBatch<ReviewMessage>).messages) {
      const reportId = typeof message.body?.reportId === "string" ? message.body.reportId : "";
      const step = await processReviewMessage(deps, reportId, message.attempts, count(env.REVIEW_MAX_RETRIES) + 1);
      console.log(`review ${reportId}: ${step.note}`);
      if (step.action === "retry") message.retry({ delaySeconds: step.delaySeconds });
      else message.ack();
    }
  },

  /** Hourly: queue reports that never got an automated review, within today's cap. */
  async scheduled(_controller, env) {
    const queued = await sweepUnreviewed(createDb(env.DB), env.REVIEWS, dailyLimit(env));
    if (queued > 0) console.log(`sweep: queued ${queued} report(s) for review`);
  },
} satisfies ExportedHandler<Env>;
