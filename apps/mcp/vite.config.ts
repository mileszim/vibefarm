import { defineConfig } from "vite";
import { cloudflare } from "@cloudflare/vite-plugin";

export default defineConfig({
  plugins: [
    cloudflare({
      // Use the website's local database, so both apps see the same content and inbox in development.
      persistState: { path: "../web/.cloudflare/state" },
    }),
  ],
});
