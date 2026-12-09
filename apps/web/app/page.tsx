import Link from "next/link";
import { DESCRIPTION, KINDS, KIND_INFO, TAGLINE, byLevelThenTitle, compose } from "@vibefarm/knowledge";
import { AgentPrompt } from "@/components/agent-prompt";
import { DocList } from "@/components/doc-list";
import { getCollection } from "@/lib/content";
import { agentPrompt, getBaseUrl } from "@/lib/site";

const sectionHeading = "mt-0 mb-1 font-serif text-2xl font-semibold";

export default async function HomePage() {
  const [collection, baseUrl] = await Promise.all([getCollection(), getBaseUrl()]);
  const recipes = collection.docs.filter((doc) => doc.kind === "recipes");
  const featured = recipes[0];
  const edgeCases = collection.docs.filter((doc) => doc.kind === "edge-cases").sort(byLevelThenTitle);
  const count = (kind: string) => collection.docs.filter((doc) => doc.kind === kind).length;

  return (
    <div className="space-y-16">
      <section className="max-w-3xl">
        <p className="mt-0 mb-3 text-sm font-semibold tracking-wider text-leaf uppercase">For people and coding agents</p>
        <h1 className="m-0 font-serif text-5xl leading-[1.05] font-semibold tracking-tight text-balance sm:text-6xl">{TAGLINE}</h1>
        <p className="mt-5 mb-0 text-xl leading-relaxed text-muted">{DESCRIPTION}</p>
        <p className="mt-4 mb-0 text-lg leading-relaxed">
          An agent can write a chat app in an afternoon. What it does not know is what the people who ran one for ten years
          learned the hard way. That is what is written down here.
        </p>
      </section>

      {featured && (
        <section className="max-w-3xl">
          <AgentPrompt prompt={agentPrompt(featured, baseUrl)} />
          <p className="mt-3 mb-0 text-sm text-muted">
            No account, key or SDK. Every page is plain Markdown at a stable URL, and an agent with web access can read all
            of it. Start from <a href="/llms.txt">llms.txt</a>.
          </p>
        </section>
      )}

      <section>
        <h2 className={sectionHeading}>Recipes</h2>
        <p className="mt-0 mb-6 max-w-3xl text-muted">{KIND_INFO.recipes.blurb}</p>
        <ul className="m-0 grid list-none gap-4 p-0 sm:grid-cols-2">
          {recipes.map((recipe) => {
            const composition = compose(collection, recipe.id);
            return (
              <li key={recipe.id}>
                <Link
                  href={`/${recipe.id}`}
                  className="block h-full rounded-xl border border-line bg-surface p-5 no-underline transition-colors hover:border-leaf"
                >
                  <span className="font-serif text-2xl font-semibold">{recipe.title}</span>
                  <span className="mt-2 block text-muted">{recipe.summary}</span>
                  {composition && (
                    <span className="mt-4 block text-sm text-leaf">
                      {composition.included.length} components and patterns · {composition.counts.edgeCases} edge cases
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
          <li className="rounded-xl border border-dashed border-line p-5 text-muted">
            <span className="font-serif text-xl font-semibold text-ink">Wanted: more recipes</span>
            <span className="mt-2 block">
              Appointment scheduling, feature flags, help desk, DMARC monitoring. If you have run one of these in production,{" "}
              <Link href="/contribute">what you learned belongs here</Link>.
            </span>
          </li>
        </ul>
      </section>

      <section>
        <h2 className={sectionHeading}>How the knowledge is organised</h2>
        <p className="mt-0 mb-6 max-w-3xl text-muted">
          Four kinds of document, each linking to the ones below it, so the same lesson is written once and reused.
        </p>
        <ul className="m-0 grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-4">
          {KINDS.map((kind) => (
            <li key={kind}>
              <Link href={`/${kind}`} className="block h-full rounded-xl border border-line p-5 no-underline transition-colors hover:border-leaf">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="font-serif text-xl font-semibold">{KIND_INFO[kind].plural}</span>
                  <span className="text-sm text-muted tabular-nums">{count(kind)}</span>
                </span>
                <span className="mt-2 block text-[0.95rem] text-muted">{KIND_INFO[kind].blurb}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="max-w-3xl">
        <h2 className={sectionHeading}>The part you only learn by running it</h2>
        <p className="mt-0 mb-6 text-muted">
          Each edge case says what goes wrong, what a correct system does instead, and how to check. Agents turn them into
          tests.
        </p>
        <DocList docs={edgeCases.slice(0, 6)} />
        <p className="mt-6 mb-0">
          <Link href="/edge-cases" className="font-semibold text-leaf">
            All {edgeCases.length} edge cases
          </Link>
        </p>
      </section>
    </div>
  );
}
