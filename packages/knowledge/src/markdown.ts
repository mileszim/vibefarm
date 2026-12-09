/** Small Markdown helpers. They all leave fenced code blocks alone. */

const FENCE = /^\s*(```|~~~)/;

function mapProse(markdown: string, transform: (line: string) => string): string {
  let fenced = false;
  return markdown
    .split("\n")
    .map((line) => {
      if (FENCE.test(line)) {
        fenced = !fenced;
        return line;
      }
      return fenced ? line : transform(line);
    })
    .join("\n");
}

export function headings(markdown: string): { depth: number; text: string }[] {
  const found: { depth: number; text: string }[] = [];
  mapProse(markdown, (line) => {
    const match = /^(#{1,6})\s+(.+?)\s*#*$/.exec(line);
    if (match) found.push({ depth: (match[1] ?? "").length, text: (match[2] ?? "").trim() });
    return line;
  });
  return found;
}

/** Push every heading down by `by` levels, capped at level 6. */
export function shiftHeadings(markdown: string, by: number): string {
  return mapProse(markdown, (line) =>
    line.replace(/^(#{1,6})(\s+)/, (_, hashes: string, space: string) => "#".repeat(Math.min(6, hashes.length + by)) + space),
  );
}

/** Turn headings into bold lead-ins, for nesting a short document inside a long one. */
export function headingsToLabels(markdown: string): string {
  return mapProse(markdown, (line) => line.replace(/^#{1,6}\s+(.+?)\s*#*$/, "**$1**"));
}

const INTERNAL_LINK = /\]\(\/((?:recipes|components|patterns|edge-cases)\/[a-z0-9-]+)(#[^)\s]*)?\)/g;

/** Links written as `[text](/kind/slug)`. */
export function internalLinks(markdown: string): { id: string }[] {
  const found: { id: string }[] = [];
  mapProse(markdown, (line) => {
    for (const match of line.matchAll(INTERNAL_LINK)) found.push({ id: match[1] ?? "" });
    return line;
  });
  return found;
}

/** Rewrite `[text](/kind/slug)` to an absolute link to the Markdown version. */
export function absolutizeLinks(markdown: string, baseUrl: string): string {
  return mapProse(markdown, (line) =>
    line.replace(INTERNAL_LINK, (_, id: string, hash: string | undefined) => `](${baseUrl}/${id}.md${hash ?? ""})`),
  );
}
