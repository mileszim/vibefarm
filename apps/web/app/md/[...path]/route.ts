import { HIT_CLOSE, HIT_OPEN } from "@vibefarm/db";
import {
  KIND_INFO,
  SCALES,
  compose,
  renderChecklist,
  renderComposition,
  renderContributeGuide,
  renderDoc,
  renderKindIndex,
  type ComposeOptions,
  type Scale,
} from "@vibefarm/knowledge";
import { getCollection, search } from "@/lib/content";
import { isKind } from "@/lib/site";

/**
 * Markdown for agents. Reached through the rewrites in proxy.ts:
 *
 *   /<kind>.md                     -> /md/index/<kind>
 *   /<kind>/<slug>.md              -> /md/doc/<kind>/<slug>
 *   /<kind>/<slug>/full.md         -> /md/full/<kind>/<slug>
 *   /<kind>/<slug>/checklist.md    -> /md/checklist/<kind>/<slug>
 *   /search.md?q=                  -> /md/search
 *   /contribute.md                 -> /md/contribute
 */

function markdown(body: string, status = 200): Response {
  return new Response(body, {
    status,
    headers: {
      "content-type": "text/markdown; charset=utf-8",
      "cache-control": "public, max-age=300",
      "access-control-allow-origin": "*",
      vary: "Accept",
    },
  });
}

function notFound(baseUrl: string): Response {
  return markdown(`# Not found\n\nThere is nothing at this address. The index of everything on this site is at ${baseUrl}/llms.txt\n`, 404);
}

function composeOptions(url: URL): ComposeOptions {
  const scale = url.searchParams.get("scale");
  return {
    scale: (SCALES as readonly string[]).includes(scale ?? "") ? (scale as Scale) : undefined,
    includeOptional: ["1", "true"].includes(url.searchParams.get("optional") ?? ""),
  };
}

export async function GET(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const url = new URL(request.url);
  const baseUrl = url.origin;
  const [view, kind = "", slug = ""] = (await params).path;

  if (view === "contribute") return markdown(renderContributeGuide(baseUrl));

  if (view === "search") {
    const query = (url.searchParams.get("q") ?? "").slice(0, 200);
    if (!query.trim()) return markdown(`# Search\n\nAdd a query: ${baseUrl}/search.md?q=webhook+retries\n`);
    const results = await search(query);
    const lines = results.map(
      ({ doc, excerpt }) =>
        `- [${doc.title}](${baseUrl}/${doc.id}.md) (${KIND_INFO[doc.kind].singular.toLowerCase()}${doc.level ? `, ${doc.level}` : ""}): ${doc.summary}\n  > ${excerpt.replaceAll(HIT_OPEN, "**").replaceAll(HIT_CLOSE, "**").replace(/\s+/g, " ")}`,
    );
    return markdown(`# Search: ${query}\n\n${results.length} results.\n\n${lines.join("\n") || "_Nothing matched._"}\n`);
  }

  if (!isKind(kind)) return notFound(baseUrl);
  const collection = await getCollection();

  if (view === "index") return markdown(renderKindIndex(collection, kind, baseUrl));

  const doc = collection.byId.get(`${kind}/${slug}`);
  if (!doc) return notFound(baseUrl);

  if (view === "doc") return markdown(renderDoc(collection, doc, baseUrl));

  if (view === "full" || view === "checklist") {
    const composition = compose(collection, doc.id, composeOptions(url));
    if (!composition) return notFound(baseUrl);
    return markdown(view === "full" ? renderComposition(collection, composition, baseUrl) : renderChecklist(composition, baseUrl));
  }

  return notFound(baseUrl);
}
