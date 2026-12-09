import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { KIND_INFO, LEVELS, LEVEL_INFO, byLevelThenTitle } from "@vibefarm/knowledge";
import { LevelBadge } from "@/components/badges";
import { DocList } from "@/components/doc-list";
import { getCollection } from "@/lib/content";
import { isKind } from "@/lib/site";

type Props = { params: Promise<{ kind: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { kind } = await params;
  if (!isKind(kind)) return {};
  return {
    title: KIND_INFO[kind].plural,
    description: KIND_INFO[kind].blurb,
    alternates: { types: { "text/markdown": `/${kind}.md` } },
  };
}

export default async function KindPage({ params }: Props) {
  const { kind } = await params;
  if (!isKind(kind)) notFound();

  const collection = await getCollection();
  const docs = collection.docs.filter((doc) => doc.kind === kind);
  const sorted = kind === "edge-cases" ? [...docs].sort(byLevelThenTitle) : [...docs].sort((a, b) => a.title.localeCompare(b.title));

  return (
    <div className="max-w-3xl">
      <h1 className="m-0 font-serif text-4xl font-semibold tracking-tight sm:text-5xl">{KIND_INFO[kind].plural}</h1>
      <p className="mt-3 mb-0 text-lg text-muted">{KIND_INFO[kind].blurb}</p>
      <p className="mt-2 mb-10 text-sm text-muted">
        {docs.length} so far · <a href={`/${kind}.md`}>as Markdown</a>
      </p>

      {kind === "edge-cases" && (
        <dl className="mt-0 mb-10 grid gap-3 rounded-xl border border-line bg-surface p-4 text-[0.95rem]">
          {LEVELS.map((level) => (
            <div key={level} className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <dt className="w-24 shrink-0">
                <LevelBadge level={level} />
              </dt>
              <dd className="m-0 min-w-0 flex-1 basis-60 text-muted">{LEVEL_INFO[level]}</dd>
            </div>
          ))}
        </dl>
      )}

      <DocList docs={sorted} />
    </div>
  );
}
