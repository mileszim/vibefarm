import { stringify } from "yaml";
import type { Draft } from "./review.ts";
import type { Kind } from "./schema.ts";

/** A one-line YAML comment, whatever the model put in the text. */
const comment = (text: string): string => `# ${text.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, " ").trim()}`;

/**
 * A drafted document as the file a maintainer edits: frontmatter with status
 * `draft`, the open questions as comments at the top, then the body.
 */
export function renderDraftFile(kind: Kind, draft: Draft, provenance: string): string {
  const frontmatter: Record<string, unknown> = { title: draft.title, summary: draft.summary, status: "draft" };
  if (draft.tags.length > 0) frontmatter.tags = draft.tags;
  if (kind === "edge-cases") {
    frontmatter.applies_to = draft.applies_to;
    frontmatter.level = draft.level;
    if (draft.scale !== "small") frontmatter.scale = draft.scale;
    if (draft.when) frontmatter.when = draft.when;
  } else {
    // Only an edge case says what it applies to. Anything else lists what it uses, which a person decides.
    frontmatter.uses = [];
  }

  const notes = [
    comment(provenance),
    "# Edit before publishing. Nothing here has been checked by a person yet.",
    ...(kind !== "edge-cases" && draft.applies_to.length > 0 ? [comment(`Related documents named in the proposal: ${draft.applies_to.join(", ")}`)] : []),
    ...(draft.open_questions.length > 0 ? ["# Open questions:", ...draft.open_questions.map((question) => comment(`- ${question}`))] : []),
  ];
  return `---\n${notes.join("\n")}\n${stringify(frontmatter, { lineWidth: 0 }).trimEnd()}\n---\n\n${draft.body.trim()}\n`;
}
