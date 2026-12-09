import { renderLlmsTxt } from "@vibefarm/knowledge";
import { getCollection } from "@/lib/content";

export async function GET(request: Request) {
  const collection = await getCollection();
  return new Response(renderLlmsTxt(collection, new URL(request.url).origin), {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, max-age=300",
      "access-control-allow-origin": "*",
    },
  });
}
