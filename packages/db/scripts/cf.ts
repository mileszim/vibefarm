/**
 * Runs the `cf` CLI from apps/web, so commands use that project's Cloudflare
 * account and, with `local`, its local development state.
 */
import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { DATABASE_ID, PLACEHOLDER_DATABASE_ID } from "../src/database.ts";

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

export function cf(args: string[], local: boolean): string {
  const result = spawnSync("pnpm", ["exec", "cf", "--quiet", ...args, ...(local ? ["--local"] : [])], {
    cwd: webDir,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  if (result.status !== 0) {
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
