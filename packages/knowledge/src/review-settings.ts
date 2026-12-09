/**
 * Settings for the automated first read of reports.
 *
 * Plain constants with no imports, read by `cloudflare.config.ts` and the Node
 * scripts. Workers get these values through their bindings instead: a module
 * that the config file imports cannot also be part of a Worker's module graph
 * in development, so Worker code must not import this file.
 *
 * To change the model, set `REVIEW_MODEL` in apps/mcp/cloudflare.config.ts (or
 * change the default here) and deploy the MCP server. The maintainer commands
 * take `--model <id>` for a one-off run. Any Workers AI text-generation model
 * that accepts `response_format` works; the review is checked the same way
 * whatever the model returns.
 */

/** The model that reviews reports. See the README for why. */
export const DEFAULT_REVIEW_MODEL = "@cf/deepseek-ai/deepseek-v4.1-flash-1017";

/** The model that drafts a document from an accepted addition (`pnpm reports draft`). */
export const DEFAULT_DRAFT_MODEL = "@cf/deepseek-ai/deepseek-v4.1-flash-1017";

/**
 * The AI Gateway that automated reviews go through, for logs, cost analytics
 * and a place to add caching or rate limits without a deploy. It has to be
 * created once in the Cloudflare account (see the README).
 */
export const AI_GATEWAY_ID = "vibefarm";

/** The queue that carries "review this report" messages from both apps to the MCP Worker. */
export const REVIEW_QUEUE = "vibefarm-reviews";

/** At most this many automated reviews start per UTC day. Reports past the cap wait until the next day. */
export const DEFAULT_REVIEW_DAILY_LIMIT = 50;

/** How often the queue redelivers a review whose model call failed, before the failure is recorded. */
export const REVIEW_QUEUE_MAX_RETRIES = 5;
