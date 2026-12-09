import { bindings, defineConfig, defineWorker } from "cf/config";
import { DATABASE_ID, DATABASE_NAME } from "@vibefarm/db/database";

export default defineConfig({
  worker: defineWorker({
    name: "vibefarm-web",
    domains: ["vibe.farm"],
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-12-09",
    compatibilityFlags: ["nodejs_compat"],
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
    },
  }),
});
