import { readFile, readdir } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseDoc, type Issue } from "./parse.ts";
import { KINDS, type Doc } from "./schema.ts";
import { validateCollection } from "./validate.ts";

export * from "./parse.ts";
export * from "./validate.ts";

/** The repository's `content/` directory. */
export const CONTENT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "../../../content");

export type Loaded = { docs: Doc[]; issues: Issue[] };

/** Read and validate every Markdown file under `content/`. */
export async function loadContent(contentDir: string = CONTENT_DIR): Promise<Loaded> {
  const docs: Doc[] = [];
  const issues: Issue[] = [];

  for (const kind of KINDS) {
    let files: string[];
    try {
      files = (await readdir(join(contentDir, kind))).filter((file) => file.endsWith(".md")).sort();
    } catch {
      continue;
    }
    for (const file of files) {
      const id = `${kind}/${file.slice(0, -".md".length)}`;
      const result = parseDoc(id, await readFile(join(contentDir, kind, file), "utf8"));
      issues.push(...result.issues);
      if (result.doc) docs.push(result.doc);
    }
  }

  issues.push(...validateCollection(docs));
  return { docs, issues };
}
export * from "./draft-file.ts";
