import type { Metadata } from "next";
import { Fragment } from "react";
import { HIT_CLOSE, HIT_OPEN } from "@vibefarm/db";
import { KIND_INFO } from "@vibefarm/knowledge";
import { DocRow } from "@/components/doc-list";
import { search } from "@/lib/content";

export const metadata: Metadata = { title: "Search", robots: { index: false } };

type Props = { searchParams: Promise<{ q?: string | string[] }> };

/** FTS5 marks matches with control characters; turn them into <mark> elements. */
function Excerpt({ text }: { text: string }) {
  const parts = text.split(HIT_OPEN);
  return (
    <p className="mt-2 mb-0 text-sm text-muted">
      {parts.map((part, index) => {
        if (index === 0) return <Fragment key={index}>{part}</Fragment>;
        const [hit, rest = ""] = part.split(HIT_CLOSE);
        return (
          <Fragment key={index}>
            <mark>{hit}</mark>
            {rest}
          </Fragment>
        );
      })}
    </p>
  );
}

export default async function SearchPage({ searchParams }: Props) {
  const { q } = await searchParams;
  const query = (Array.isArray(q) ? q[0] : q)?.slice(0, 200).trim() ?? "";
  const results = query ? await search(query) : [];

  return (
    <div className="max-w-3xl">
      <h1 className="m-0 font-serif text-4xl font-semibold tracking-tight">Search</h1>
      <form action="/search" method="get" role="search" className="mt-6 flex gap-2">
        <input
          type="search"
          name="q"
          defaultValue={query}
          aria-label="Search everything"
          placeholder="webhook retries, unread counts, revoked access…"
          className="h-11 min-w-0 flex-1 rounded-md border border-line bg-surface px-3 text-base placeholder:text-muted focus-visible:outline-2 focus-visible:outline-leaf"
        />
        <button type="submit" className="h-11 cursor-pointer rounded-md bg-leaf px-4 font-semibold text-paper hover:opacity-90">
          Search
        </button>
      </form>

      {query && (
        <p className="mt-6 mb-6 text-muted">
          {results.length === 0 ? "Nothing matched" : `${results.length} ${results.length === 1 ? "result" : "results"}`} for
          “{query}”.
        </p>
      )}

      <ul className="m-0 list-none p-0">
        {results.map(({ doc, excerpt }) => (
          <DocRow key={doc.id} doc={doc} badges={<span className="text-xs text-muted">{KIND_INFO[doc.kind].singular}</span>}>
            <Excerpt text={excerpt} />
          </DocRow>
        ))}
      </ul>
    </div>
  );
}
