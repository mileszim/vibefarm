import type { MetadataRoute } from "next";
import { KINDS } from "@vibefarm/knowledge";
import { getCollection } from "@/lib/content";
import { PRODUCTION_URL } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const collection = await getCollection();
  return [
    { url: PRODUCTION_URL },
    { url: `${PRODUCTION_URL}/about` },
    ...KINDS.map((kind) => ({ url: `${PRODUCTION_URL}/${kind}` })),
    ...collection.docs.map((doc) => ({ url: `${PRODUCTION_URL}/${doc.id}` })),
  ];
}
