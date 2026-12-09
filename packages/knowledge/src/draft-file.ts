import { stringify } from "yaml";
import type { Draft } from "./review.ts";
import type { Kind, Use } from "./schema.ts";

/** A one-line YAML comment, whatever the model put in the text. */
const comment = (text: string): string => `# ${text.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, " ").trim()}`;

/** A dependency as it is written in frontmatter: the defaults (`scale: small`) and empty fields left out. */
function useEntry(use: Use): Record<string, string> {
  return {
    ref: use.ref,
    need: use.need,
    ...(use.scale !== "small" ? { scale: use.scale } : {}),
    ...(use.when ? { when: use.when } : {}),
    ...(use.note ? { note: use.note } : {}),
  };
}

/**
 * A drafted document as the file a maintainer edits: frontmatter with status
 * `draft`, the open questions as comments at the top, then the body.
 *
 * A recipe, component or pattern takes its `uses` from the proposal, with
 * every reference already resolved to a document. An edge case takes
 * `applies_to` from the draft.
 */
export function renderDraftFile(kind: Kind, draft: Draft, provenance: string, uses: Use[] = []): string {
  const frontmatter: Record<string, unknown> = { title: draft.title, summary: draft.summary, status: "draft" };
  if (draft.tags.length > 0) frontmatter.tags = draft.tags;
  if (kind === "edge-cases") {
    frontmatter.applies_to = draft.applies_to;
    frontmatter.level = draft.level;
    if (draft.scale !== "small") frontmatter.scale = draft.scale;
    if (draft.when) frontmatter.when = draft.when;
  } else {
    frontmatter.uses = uses.map(useEntry);
  }

  const notes = [
    comment(provenance),
    "# Edit before publishing. Nothing here has been checked by a person yet.",
    ...(kind !== "edge-cases" && uses.length === 0 ? ["# The proposal listed no dependencies: fill in `uses` if it is built from other documents."] : []),
    ...(kind !== "edge-cases" && draft.applies_to.length > 0 ? [comment(`Related documents named in the proposal: ${draft.applies_to.join(", ")}`)] : []),
    ...(draft.open_questions.length > 0 ? ["# Open questions:", ...draft.open_questions.map((question) => comment(`- ${question}`))] : []),
  ];
  return `---\n${notes.join("\n")}\n${stringify(frontmatter, { lineWidth: 0 }).trimEnd()}\n---\n\n${draft.body.trim()}\n`;
}
