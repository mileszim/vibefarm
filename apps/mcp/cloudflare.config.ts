import { bindings, defineConfig, defineWorker, triggers } from "cf/config";
import { DATABASE_ID, DATABASE_NAME } from "@vibefarm/db/database";
import {
  AI_GATEWAY_ID,
  DEFAULT_REVIEW_DAILY_LIMIT,
  DEFAULT_REVIEW_MODEL,
  REVIEW_QUEUE,
  REVIEW_QUEUE_MAX_RETRIES,
} from "@vibefarm/knowledge/review-settings";

export default defineConfig(({ mode }) => ({
  worker: defineWorker({
    name: "vibefarm-mcp",
    domains: ["mcp.vibe.farm"],
    // A path rather than a typed import: the Worker's Env type is generated from this file.
    entrypoint: "./src/index.ts",
    compatibilityDate: "2026-12-09",
    compatibilityFlags: ["nodejs_compat"],
    // Workers Logs and Traces, queryable in the dashboard. Every invocation is kept: tool calls,
    // queued reviews and the hourly sweep, with spans for D1, the queue, Workers AI and fetches.
    observability: {
      enabled: true,
      logs: { enabled: true, invocationLogs: true },
      traces: { enabled: true },
    },
    triggers: [
      // The automated first read of reports. One at a time, so the daily cap is counted exactly.
      triggers.queue({ name: REVIEW_QUEUE, maxBatchSize: 1, maxConcurrency: 1, maxRetries: REVIEW_QUEUE_MAX_RETRIES }),
      // Picks up reports that were never queued, or that waited for the daily cap.
      triggers.scheduled({ schedule: "17 * * * *" }),
    ],
    env: {
      // The same database the website reads, and the same inbox it writes to.
      DB: bindings.d1({ name: DATABASE_NAME, id: DATABASE_ID }),
      // Shared with the website's report endpoint: ten reports a minute per sender.
      REPORT_LIMIT: bindings.rateLimit({ namespace: "1001", simple: { limit: 10, period: 60 } }),
      // Where links in tool results point.
      SITE_URL: bindings.text(mode === "development" ? "http://localhost:5173" : "https://vibe.farm"),
      // Reports to review. Both apps send to it; this Worker consumes it.
      REVIEWS: bindings.queue({ name: REVIEW_QUEUE }),
      // Workers AI, for the automated first read. Always the real service, also in development.
      AI: bindings.ai({ dev: { remote: true } }),
      // The model that reviews reports. Change it here and deploy.
      REVIEW_MODEL: bindings.text(DEFAULT_REVIEW_MODEL),
      // AI Gateway for review calls. Empty in development, so local runs do not need the gateway to exist.
      AI_GATEWAY: bindings.text(mode === "development" ? "" : AI_GATEWAY_ID),
      // At most this many automated reviews start per UTC day.
      REVIEW_DAILY_LIMIT: bindings.text(String(DEFAULT_REVIEW_DAILY_LIMIT)),
      // Must match maxRetries on the queue trigger above.
      REVIEW_MAX_RETRIES: bindings.text(String(REVIEW_QUEUE_MAX_RETRIES)),
    },
  }),
}));
