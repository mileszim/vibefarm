import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { KIND_INFO, LEVEL_INFO, SCALE_INFO, STATUS_INFO, compose, type Doc } from "@vibefarm/knowledge";
import { AgentPrompt } from "@/components/agent-prompt";
import { LevelBadge, NeedBadge, ScaleBadge, StatusBadge } from "@/components/badges";
import { DocRow } from "@/components/doc-list";
import { getCollection } from "@/lib/content";
import { renderMarkdown } from "@/lib/markdown";
import { agentPrompt, editUrl, getBaseUrl, isKind, sourcePath, sourceUrl } from "@/lib/site";

type Props = { params: Promise<{ kind: string; slug: string }> };

async function findDoc({ params }: Props) {
  const { kind, slug } = await params;
  if (!isKind(kind)) return null;
  const collection = await getCollection();
  const doc = collection.byId.get(`${kind}/${slug}`);
  return doc ? { collection, doc } : null;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const found = await findDoc(props);
  if (!found) return {};
  return {
    title: found.doc.title,
    description: found.doc.summary,
    alternates: { canonical: `/${found.doc.id}`, types: { "text/markdown": `/${found.doc.id}.md` } },
  };
}

const asideHeading = "mt-0 mb-2 text-xs font-semibold tracking-wider text-muted uppercase";
const asideLink = "text-leaf underline decoration-1 underline-offset-3 hover:decoration-2";

export default async function DocPage(props: Props) {
  const found = await findDoc(props);
  if (!found) notFound();
  const { collection, doc } = found;

  const baseUrl = await getBaseUrl();
  const isEdgeCase = doc.kind === "edge-cases";
  const edgeCases = collection.edgeCasesFor.get(doc.id) ?? [];
  const usedBy = collection.usedBy.get(doc.id) ?? [];
  const parents = doc.appliesTo.map((id) => collection.byId.get(id)).filter((parent): parent is Doc => !!parent);
  const composition = isEdgeCase ? null : compose(collection, doc.id);
  const source = sourceUrl(doc);
  const edit = editUrl(doc);

  return (
    <div className="grid gap-x-14 gap-y-12 lg:grid-cols-[minmax(0,1fr)_19rem]">
      <article className="min-w-0 max-w-3xl">
        <p className="mt-0 mb-3 text-sm">
          <Link href={`/${doc.kind}`} className="font-semibold tracking-wider text-leaf uppercase no-underline hover:underline">
            {KIND_INFO[doc.kind].singular}
          </Link>
        </p>
        <h1 className="m-0 font-serif text-4xl leading-[1.1] font-semibold tracking-tight text-balance sm:text-5xl">{doc.title}</h1>
        <p className="mt-4 mb-0 text-xl leading-relaxed text-muted">{doc.summary}</p>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          {doc.level && <LevelBadge level={doc.level} />}
          {isEdgeCase && <ScaleBadge scale={doc.scale} />}
          <StatusBadge status={doc.status} />
          {doc.tags.map((tag) => (
            <span key={tag} className="text-sm text-muted">
              #{tag}
            </span>
          ))}
        </div>

        {isEdgeCase && (
          <div className="mt-6 space-y-1 rounded-xl border border-line bg-surface p-4 text-[0.95rem]">
            {doc.level && (
              <p className="m-0">
                <strong className="font-semibold capitalize">{doc.level}:</strong> {LEVEL_INFO[doc.level]}
              </p>
            )}
            <p className="m-0">
              <strong className="font-semibold">Scale:</strong> {SCALE_INFO[doc.scale]}
            </p>
            {doc.when && (
              <p className="m-0">
                <strong className="font-semibold">Applies when</strong> {doc.when}.
              </p>
            )}
          </div>
        )}

        <div className="prose mt-10" dangerouslySetInnerHTML={{ __html: renderMarkdown(doc.body) }} />

        {doc.uses.length > 0 && (
          <section className="mt-14 border-t border-line pt-8">
            <h2 className="mt-0 mb-1 font-serif text-2xl font-semibold">Built from</h2>
            <p className="mt-0 mb-6 text-muted">
              The components and patterns this {KIND_INFO[doc.kind].singular.toLowerCase()} relies on, and what is particular about
              how it uses each one.
            </p>
            <ul className="m-0 list-none p-0">
              {doc.uses.map((use) => {
                const target = collection.byId.get(use.ref);
                if (!target) return null;
                return (
                  <DocRow
                    key={use.ref}
                    doc={target}
                    badges={
                      <>
                        <NeedBadge need={use.need} />
                        <ScaleBadge scale={use.scale} />
                        <span className="text-xs text-muted">{KIND_INFO[target.kind].singular}</span>
                      </>
                    }
                  >
                    {use.when && <p className="mt-1 mb-0 text-sm text-muted italic">When {use.when}.</p>}
                    {use.note && (
                      <p className="mt-2 mb-0 border-l-2 border-leaf pl-3 text-[0.95rem]">
                        <span className="font-semibold">Here:</span> {use.note}
                      </p>
                    )}
                  </DocRow>
                );
              })}
            </ul>
          </section>
        )}

        {edgeCases.length > 0 && (
          <section className="mt-14 border-t border-line pt-8">
            <h2 className="mt-0 mb-1 font-serif text-2xl font-semibold">Edge cases</h2>
            <p className="mt-0 mb-6 text-muted">
              {edgeCases.length} that apply directly to this {KIND_INFO[doc.kind].singular.toLowerCase()}.
              {composition && composition.counts.edgeCases > edgeCases.length && (
                <>
                  {" "}
                  Counting everything it is built from, there are {composition.counts.edgeCases}:{" "}
                  <a href={`/${doc.id}/checklist.md`} className={asideLink}>
                    see the full checklist
                  </a>
                  .
                </>
              )}
            </p>
            <ul className="m-0 list-none p-0">
              {edgeCases.map((edgeCase) => (
                <DocRow key={edgeCase.id} doc={edgeCase} />
              ))}
            </ul>
          </section>
        )}

        {doc.sources.length > 0 && (
          <section className="mt-14 border-t border-line pt-8">
            <h2 className="mt-0 mb-4 font-serif text-2xl font-semibold">Sources</h2>
            <ul className="m-0 list-disc space-y-2 pl-5">
              {doc.sources.map((item) => (
                <li key={item.title}>
                  {item.url ? (
                    <a href={item.url} className={asideLink} rel="noopener noreferrer">
                      {item.title}
                    </a>
                  ) : (
                    item.title
                  )}
                  {item.note && <span className="text-muted"> — {item.note}</span>}
                </li>
              ))}
            </ul>
          </section>
        )}
      </article>

      <aside className="space-y-8 text-[0.95rem] lg:sticky lg:top-6 lg:self-start">
        <AgentPrompt prompt={agentPrompt(doc, baseUrl)} heading="For your coding agent" />

        <section>
          <h2 className={asideHeading}>Read as Markdown</h2>
          <ul className="m-0 list-none space-y-1.5 p-0">
            <li>
              <a href={`/${doc.id}.md`} className={asideLink}>
                This page
              </a>
            </li>
            {composition && (
              <>
                <li>
                  <a href={`/${doc.id}/full.md`} className={asideLink}>
                    Complete version
                  </a>
                  <span className="text-muted"> · {composition.counts.documents} documents in one</span>
                </li>
                <li>
                  <a href={`/${doc.id}/checklist.md`} className={asideLink}>
                    Checklist
                  </a>
                  <span className="text-muted"> · {composition.counts.edgeCases} edge cases</span>
                </li>
              </>
            )}
          </ul>
        </section>

        {parents.length > 0 && (
          <section>
            <h2 className={asideHeading}>Applies to</h2>
            <ul className="m-0 list-none space-y-1.5 p-0">
              {parents.map((parent) => (
                <li key={parent.id}>
                  <Link href={`/${parent.id}`} className={asideLink}>
                    {parent.title}
                  </Link>
                  <span className="text-muted"> · {KIND_INFO[parent.kind].singular.toLowerCase()}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {usedBy.length > 0 && (
          <section>
            <h2 className={asideHeading}>Used by</h2>
            <ul className="m-0 list-none space-y-1.5 p-0">
              {usedBy.map(({ doc: parent }) => (
                <li key={parent.id}>
                  <Link href={`/${parent.id}`} className={asideLink}>
                    {parent.title}
                  </Link>
                  <span className="text-muted"> · {KIND_INFO[parent.kind].singular.toLowerCase()}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section>
          <h2 className={asideHeading}>Maturity</h2>
          <p className="m-0">
            <StatusBadge status={doc.status} />
          </p>
          <p className="mt-2 mb-0 text-muted">{STATUS_INFO[doc.status]}</p>
        </section>

        <section>
          <h2 className={asideHeading}>Source</h2>
          {source && edit ? (
            <p className="m-0">
              <a href={source} className={asideLink}>
                View on GitHub
              </a>{" "}
              ·{" "}
              <a href={edit} className={asideLink}>
                Suggest a change
              </a>
            </p>
          ) : (
            <p className="m-0 font-mono text-[0.8rem] break-all text-muted">{sourcePath(doc)}</p>
          )}
        </section>
      </aside>
    </div>
  );
}
