/**
 * Runs the `cf` CLI from apps/web, so commands use that project's Cloudflare
 * account and, with `local`, its local development state.
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import { chatInput, responseText, type ReviewModel } from "@vibefarm/knowledge";
import { DATABASE_ID, PLACEHOLDER_DATABASE_ID } from "../src/database.ts";
import type { Database } from "../src/index.ts";
import * as schema from "../src/schema.ts";

const here = dirname(fileURLToPath(import.meta.url));
const webDir = resolve(here, "../../../apps/web");

export const migrationsDir = resolve(here, "../migrations");

/** Reads `--local` or `--remote` from the arguments and refuses remote until the database exists. */
export function target(args: string[]): { local: boolean; database: string; label: string } {
  const local = args.includes("--local");
  if (local === args.includes("--remote")) {
    console.error("Pass exactly one of --local or --remote.");
    process.exit(1);
  }
  if (!local && DATABASE_ID === PLACEHOLDER_DATABASE_ID) {
    console.error(
      "There is no real D1 database ID yet. Create the database (cf d1 create --name vibefarm), then put its ID in packages/db/src/database.ts or set VIBEFARM_D1_ID.",
    );
    process.exit(1);
  }
  return { local, database: DATABASE_ID, label: local ? "local" : "remote" };
}

/** Run `cf`. A failure ends the process, unless `throwOnError` is set. */
export function cf(args: string[], local: boolean, throwOnError = false): string {
  const result = spawnSync("pnpm", ["exec", "cf", "--quiet", ...args, ...(local ? ["--local"] : [])], {
    cwd: webDir,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  if (result.status !== 0) {
    if (throwOnError) throw new Error(`cf ${args.slice(0, 2).join(" ")} failed: ${`${result.stderr}\n${result.stdout}`.trim().slice(0, 2000)}`);
    console.error(result.stdout, result.stderr);
    process.exit(result.status ?? 1);
  }
  return result.stdout;
}

/** A SQL literal. */
export const q = (value: string | number | null | undefined): string =>
  value === null || value === undefined ? "NULL" : typeof value === "number" ? String(value) : `'${value.replaceAll("'", "''")}'`;

/** Run one statement and return its rows as objects. */
export function query(sql: string, local: boolean): Record<string, unknown>[] {
  const output = cf(["d1", "raw", DATABASE_ID, "--sql", sql], local);
  const parsed = JSON.parse(output.slice(output.indexOf("["))) as { results: { columns: string[]; rows: unknown[][] } }[];
  const { columns, rows } = parsed[0]?.results ?? { columns: [], rows: [] };
  return rows.map((row) => Object.fromEntries(columns.map((column, index) => [column, row[index]])));
}

/**
 * Write a JSON file to a private scratch directory, hand its path to `use`,
 * and remove it afterwards. For request bodies too large or too awkward to
 * pass as a command-line argument.
 */
function withJsonFile<T>(value: unknown, use: (path: string) => T): T {
  const scratch = mkdtempSync(join(tmpdir(), "vibefarm-"));
  try {
    const file = join(scratch, "body.json");
    writeFileSync(file, JSON.stringify(value));
    return use(file);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

/**
 * Put parameters into a statement as SQL literals. `cf d1 raw` only takes
 * string parameters, so numbers and NULL cannot be bound. Placeholders inside
 * quoted text are left alone.
 */
export function inline(statement: string, params: unknown[]): string {
  let index = 0;
  let out = "";
  let quote: string | null = null;
  for (const char of statement) {
    if (quote) {
      if (char === quote) quote = null;
      out += char;
    } else if (char === "'" || char === '"' || char === "`") {
      quote = char;
      out += char;
    } else if (char === "?") {
      const value = params[index++];
      out += typeof value === "boolean" ? (value ? "1" : "0") : q(value as string | number | null | undefined);
    } else out += char;
  }
  if (index !== params.length) throw new Error(`statement has ${index} placeholders for ${params.length} parameters`);
  return out;
}

type RawResult = { results: { columns: string[]; rows: unknown[][] } };

function runBatch(statements: { sql: string; params: unknown[] }[], local: boolean): RawResult[] {
  const output = withJsonFile(
    statements.map((statement) => ({ sql: inline(statement.sql, statement.params) })),
    (file) => cf(["d1", "raw", DATABASE_ID, "--batch", `@${file}`], local),
  );
  return JSON.parse(output.slice(output.indexOf("["))) as RawResult[];
}

const shape = (result: RawResult | undefined, method: string): { rows: unknown[] } => {
  const rows = result?.results.rows ?? [];
  // For "get", drizzle wants the single row itself; for everything else, all rows.
  return method === "get" ? { rows: rows[0] ?? (undefined as unknown as unknown[]) } : { rows };
};

/**
 * The Drizzle database the Workers use, reached through `cf d1 raw`, so the
 * maintainer's scripts run the same queries as the site and the MCP server.
 * Each call starts the `cf` CLI, so it is slow; fine for a command line.
 */
export function database(local: boolean): Database {
  const db = drizzle(
    async (statement, params, method) => shape(runBatch([{ sql: statement, params }], local)[0], method),
    async (batch) => runBatch(batch, local).map((result, index) => shape(result, batch[index]?.method ?? "all")),
    { schema },
  );
  // The same query builder over a different driver. Only methods both drivers have are used.
  return db as unknown as Database;
}

/**
 * A Workers AI model reached through `cf ai run`, with the maintainer's own
 * Cloudflare login. These calls do not go through AI Gateway: the CLI has no
 * option for it. They are the maintainer's own, occasional calls; the
 * automated reviews in the MCP Worker go through the gateway.
 */
export function cliModel(id: string): ReviewModel {
  return {
    id,
    async complete(request) {
      const output = withJsonFile(chatInput(request), (file) => cf(["ai", "run", id, "--body", `@${file}`], false, true));
      let result: unknown;
      try {
        result = JSON.parse(output.slice(output.indexOf("{")));
      } catch {
        return output;
      }
      return responseText(result);
    },
  };
}
