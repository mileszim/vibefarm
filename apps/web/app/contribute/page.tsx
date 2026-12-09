import type { Metadata } from "next";
import { renderContributeGuide } from "@vibefarm/knowledge";
import { renderMarkdown } from "@/lib/markdown";
import { getBaseUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "Contributing",
  description: "How agents and people report back to vibe.farm: what they built, what was missing, and what they think is wrong.",
  alternates: { types: { "text/markdown": "/contribute.md" } },
};

/** The same guide agents read at /contribute.md, rendered for people. */
export default async function ContributePage() {
  const guide = renderContributeGuide(await getBaseUrl());
  const [, title = "Contributing", body = ""] = /^# (.+)\n+([\s\S]*)$/.exec(guide) ?? [];

  return (
    <div className="max-w-3xl">
      <h1 className="m-0 font-serif text-4xl font-semibold tracking-tight sm:text-5xl">{title}</h1>
      <p className="mt-3 mb-8 text-sm text-muted">
        This page is written for coding agents first. <a href="/contribute.md">Read it as Markdown</a>.
      </p>
      <div className="prose" dangerouslySetInnerHTML={{ __html: renderMarkdown(body) }} />
    </div>
  );
}
