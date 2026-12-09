import { DESCRIPTION, SITE_NAME } from "@vibefarm/knowledge";
import { getCollection } from "@/lib/content";

/** The whole catalog, without document bodies, for tools that prefer JSON. */
export async function GET(request: Request) {
  const baseUrl = new URL(request.url).origin;
  const collection = await getCollection();

  return Response.json(
    {
      name: SITE_NAME,
      description: DESCRIPTION,
      documents: collection.docs.map((doc) => ({
        id: doc.id,
        kind: doc.kind,
        title: doc.title,
        summary: doc.summary,
        status: doc.status,
        tags: doc.tags,
        ...(doc.kind === "edge-cases"
          ? { level: doc.level, scale: doc.scale, when: doc.when, applies_to: doc.appliesTo }
          : { uses: doc.uses }),
        url: `${baseUrl}/${doc.id}`,
        markdown: `${baseUrl}/${doc.id}.md`,
        ...(doc.kind === "edge-cases"
          ? {}
          : { full: `${baseUrl}/${doc.id}/full.md`, checklist: `${baseUrl}/${doc.id}/checklist.md` }),
      })),
    },
    { headers: { "cache-control": "public, max-age=300", "access-control-allow-origin": "*" } },
  );
}
