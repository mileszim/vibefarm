import { parse as parseYaml } from "yaml";
import { KINDS, frontmatterSchemas, isSlug, type Doc, type Kind } from "./schema.ts";

export type Issue = { id: string; severity: "error" | "warning"; message: string };

export type ParseResult = { doc: Doc; issues: Issue[] } | { doc: null; issues: Issue[] };

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/;

export function splitId(id: string): { kind: Kind; slug: string } | null {
  const slash = id.indexOf("/");
  if (slash < 0) return null;
  const kind = id.slice(0, slash) as Kind;
  const slug = id.slice(slash + 1);
  if (!KINDS.includes(kind) || !isSlug(slug)) return null;
  return { kind, slug };
}

/** Parse one content file. `id` is `<kind>/<slug>`, derived from its path. */
export function parseDoc(id: string, raw: string): ParseResult {
  const error = (message: string): ParseResult => ({ doc: null, issues: [{ id, severity: "error", message }] });

  const parts = splitId(id);
  if (!parts) return error("path must be content/<kind>/<slug>.md with a lowercase, hyphenated slug");

  const match = FRONTMATTER.exec(raw);
  if (!match) return error("missing YAML frontmatter block (--- ... ---) at the top of the file");

  let data: unknown;
  try {
    data = parseYaml(match[1] ?? "");
  } catch (cause) {
    return error(`frontmatter is not valid YAML: ${(cause as Error).message}`);
  }

  const parsed = frontmatterSchemas[parts.kind].safeParse(data ?? {});
  if (!parsed.success) {
    return {
      doc: null,
      issues: parsed.error.issues.map((issue) => ({
        id,
        severity: "error" as const,
        message: `frontmatter ${issue.path.join(".") || "(root)"}: ${issue.message}`,
      })),
    };
  }

  const fm = parsed.data;
  const doc: Doc = {
    id,
    kind: parts.kind,
    slug: parts.slug,
    title: fm.title,
    summary: fm.summary,
    status: fm.status,
    tags: fm.tags,
    sources: fm.sources,
    uses: "uses" in fm ? fm.uses : [],
    appliesTo: "applies_to" in fm ? fm.applies_to : [],
    level: "level" in fm ? fm.level : null,
    scale: "scale" in fm ? fm.scale : "small",
    when: "when" in fm ? (fm.when ?? null) : null,
    body: (match[2] ?? "").trim(),
  };
  return { doc, issues: [] };
}
