import { bindings, defineConfig, defineWorker } from "cf/config";
import { DATABASE_ID, DATABASE_NAME } from "@vibefarm/db/database";
import { REVIEW_QUEUE } from "@vibefarm/knowledge/review-settings";

export default defineConfig({
  worker: defineWorker({
    name: "vibefarm-web",
    domains: ["vibe.farm"],
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-12-09",
    compatibilityFlags: ["nodejs_compat"],
    // Workers Logs and Traces, queryable in the dashboard. Every request is kept,
    // with spans for D1, the rate limiter and the review queue.
    observability: {
      enabled: true,
      logs: { enabled: true, invocationLogs: true },
      traces: { enabled: true },
    },
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ASSETS: bindings.assets(),
      DB: bindings.d1({ name: DATABASE_NAME, id: DATABASE_ID }),
      // Ten reports a minute per sender. See app/api/reports/route.ts.
      REPORT_LIMIT: bindings.rateLimit({ namespace: "1001", simple: { limit: 10, period: 60 } }),
      // New reports are queued for an automated first read, done by the MCP Worker.
      REVIEWS: bindings.queue({ name: REVIEW_QUEUE }),
    },
  }),
});
