import { bindings, defineConfig, defineWorker } from "cf/config";
import { DATABASE_ID, DATABASE_NAME } from "@vibefarm/db/database";

export default defineConfig(({ mode }) => ({
  worker: defineWorker({
    name: "vibefarm-mcp",
    domains: ["mcp.vibe.farm"],
    // A path rather than a typed import: the Worker's Env type is generated from this file.
    entrypoint: "./src/index.ts",
    compatibilityDate: "2026-12-09",
    compatibilityFlags: ["nodejs_compat"],
    env: {
      // The same database the website reads, and the same inbox it writes to.
      DB: bindings.d1({ name: DATABASE_NAME, id: DATABASE_ID }),
      // Shared with the website's report endpoint: ten reports a minute per sender.
      REPORT_LIMIT: bindings.rateLimit({ namespace: "1001", simple: { limit: 10, period: 60 } }),
      // Where links in tool results point.
      SITE_URL: bindings.text(mode === "development" ? "http://localhost:5173" : "https://vibe.farm"),
    },
  }),
}));
