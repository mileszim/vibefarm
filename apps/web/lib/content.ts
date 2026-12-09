import { cache } from "react";
import { env } from "cloudflare:workers";
import { createDb, loadDocs, searchDocs, type SearchHit } from "@vibefarm/db";
import { buildCollection, type Collection, type Doc } from "@vibefarm/knowledge";

export const db = () => createDb(env.DB);

/** The whole collection, loaded from D1 once per request. */
export const getCollection = cache(async (): Promise<Collection> => buildCollection(await loadDocs(db())));

export type SearchResult = { doc: Doc; excerpt: string };

export async function search(query: string): Promise<SearchResult[]> {
  const [collection, hits] = await Promise.all([getCollection(), searchDocs(db(), query)]);
  return hits.flatMap((hit: SearchHit) => {
    const doc = collection.byId.get(hit.id);
    return doc ? [{ doc, excerpt: hit.excerpt }] : [];
  });
}
