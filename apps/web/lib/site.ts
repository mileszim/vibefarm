import { headers } from "next/headers";
import { KINDS, type Doc, type Kind } from "@vibefarm/knowledge";

export const PRODUCTION_URL = "https://vibe.farm";

/**
 * The public GitHub repository, e.g. "https://github.com/your-org/vibefarm".
 * While this is null the site shows file paths instead of "view source" links.
 */
export const GITHUB_REPO: string | null = null;

export const isKind = (value: string): value is Kind => (KINDS as readonly string[]).includes(value);

/** The origin this request came in on, so links work locally and on previews. */
export async function getBaseUrl(): Promise<string> {
  const incoming = await headers();
  const host = incoming.get("x-forwarded-host") ?? incoming.get("host");
  if (!host) return PRODUCTION_URL;
  const local = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host);
  return `${incoming.get("x-forwarded-proto") ?? (local ? "http" : "https")}://${host}`;
}

export const sourcePath = (doc: Doc) => `content/${doc.id}.md`;

export function sourceUrl(doc: Doc): string | null {
  return GITHUB_REPO ? `${GITHUB_REPO}/blob/main/${sourcePath(doc)}` : null;
}

export function editUrl(doc: Doc): string | null {
  return GITHUB_REPO ? `${GITHUB_REPO}/edit/main/${sourcePath(doc)}` : null;
}

/** The sentence a person can paste into their coding agent. */
export function agentPrompt(doc: Doc, baseUrl: string): string {
  const url = `${baseUrl}/${doc.id}`;
  switch (doc.kind) {
    case "recipes":
      return `Build ${withArticle(inSentence(doc.title))} application using the recipe and engineering knowledge at ${url}/full.md. Adapt it to my existing codebase, technology stack and requirements. Before you write code, tell me which parts you plan to leave out and why, and ask me about any decisions the recipe says are mine to make.`;
    case "components":
    case "patterns":
      return `Use the engineering knowledge at ${url}/full.md to implement or review ${inSentence(doc.title)} in my codebase. Adapt it to my stack, and turn the edge cases that apply into tests.`;
    case "edge-cases":
      return `Check whether my codebase handles this edge case: ${url}.md. If it does not, show me where it goes wrong, fix it, and add a test based on the "How to verify" section.`;
  }
}

/** A title lowercased to sit inside a sentence, keeping acronyms such as "AI" as they are. */
function inSentence(title: string): string {
  return title
    .split(" ")
    .map((word) => (/^[A-Z0-9]{2,}$/.test(word) ? word : word.toLowerCase()))
    .join(" ");
}

function withArticle(phrase: string): string {
  return `${/^[aeiou]/i.test(phrase) ? "an" : "a"} ${phrase}`;
}
