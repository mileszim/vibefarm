import Link from "next/link";
import type { ReactNode } from "react";
import type { Doc } from "@vibefarm/knowledge";
import { LevelBadge, ScaleBadge } from "./badges";

/** One row linking to a document: title, badges, one-line summary. */
export function DocRow({ doc, badges, children }: { doc: Doc; badges?: ReactNode; children?: ReactNode }) {
  return (
    <li className="border-t border-line py-4 first:border-t-0 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        {doc.level && <LevelBadge level={doc.level} />}
        <Link href={`/${doc.id}`} className="font-serif text-lg leading-snug font-semibold no-underline hover:underline">
          {doc.title}
        </Link>
        {doc.kind === "edge-cases" && <ScaleBadge scale={doc.scale} />}
        {badges}
      </div>
      <p className="mt-1 mb-0 text-[0.95rem] text-muted">{doc.summary}</p>
      {doc.when && doc.kind === "edge-cases" && <p className="mt-1 mb-0 text-sm text-muted italic">Applies when {doc.when}.</p>}
      {children}
    </li>
  );
}

export function DocList({ docs }: { docs: Doc[] }) {
  if (docs.length === 0) return <p className="text-muted">Nothing here yet.</p>;
  return (
    <ul className="m-0 list-none p-0">
      {docs.map((doc) => (
        <DocRow key={doc.id} doc={doc} />
      ))}
    </ul>
  );
}
