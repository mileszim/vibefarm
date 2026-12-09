import type { Metadata } from "next";
import {
  KINDS,
  KIND_INFO,
  LEVELS,
  LEVEL_INFO,
  NEEDS,
  NEED_INFO,
  SCALES,
  SCALE_INFO,
  STATUSES,
  STATUS_INFO,
} from "@vibefarm/knowledge";
import { GITHUB_REPO } from "@/lib/site";

export const metadata: Metadata = {
  title: "How it works",
  description: "What vibe.farm is, how its knowledge is organised, how agents read it, and how to contribute.",
};

function Terms({ terms }: { terms: [string, string][] }) {
  return (
    <dl className="my-4 grid gap-2">
      {terms.map(([term, meaning]) => (
        <div key={term} className="flex flex-wrap gap-x-4 gap-y-0.5">
          <dt className="w-32 shrink-0 font-mono text-[0.9rem]">{term}</dt>
          <dd className="m-0 min-w-0 flex-1 basis-64 text-muted">{meaning}</dd>
        </div>
      ))}
    </dl>
  );
}

const entries = <T extends string>(keys: readonly T[], info: Record<T, string>): [string, string][] =>
  keys.map((key) => [key, info[key]]);

export default function AboutPage() {
  return (
    <div className="prose max-w-3xl">
      <h1 className="m-0 font-serif text-4xl font-semibold tracking-tight sm:text-5xl">How it works</h1>

      <p className="mt-6 text-xl text-muted">
        Coding agents have made it practical to build your own version of software you used to rent. What they cannot supply
        is the knowledge a product team accumulates by running that software for years. vibe.farm is where that knowledge
        gets written down, in the open, for anyone to use.
      </p>

      <h2 id="what-is-here">What is here</h2>
      <p>The knowledge behind software, not the software. There is no code to copy. There are four kinds of document:</p>
      <ul>
        {KINDS.map((kind) => (
          <li key={kind}>
            <a href={`/${kind}`}>
              <strong>{KIND_INFO[kind].plural}</strong>
            </a>
            . {KIND_INFO[kind].blurb}
          </li>
        ))}
      </ul>
      <p>
        A recipe lists the components and patterns it is built from. Components list theirs. Edge cases attach to whichever
        of those they belong to, and one edge case can belong to several. Nothing is written twice.
      </p>

      <h2 id="what-applies">Deciding what applies</h2>
      <p>
        A chat tool for ten colleagues should not carry the requirements of one serving a million strangers. Every link
        between documents and every edge case says how much it matters and from what size of deployment, so that a reader,
        human or agent, can leave things out on purpose.
      </p>
      <p>How strongly a recipe or component depends on something:</p>
      <Terms terms={entries(NEEDS, NEED_INFO)} />
      <p>How binding an edge case is:</p>
      <Terms terms={entries(LEVELS, LEVEL_INFO)} />
      <p>The smallest deployment at which something starts to matter:</p>
      <Terms terms={entries(SCALES, SCALE_INFO)} />
      <p>How far the guidance itself can be trusted:</p>
      <Terms terms={entries(STATUSES, STATUS_INFO)} />

      <h2 id="agents">How agents read it</h2>
      <p>With ordinary web requests. There is no account, key, SDK or protocol to set up.</p>
      <ul>
        <li>
          <a href="/llms.txt">
            <code>/llms.txt</code>
          </a>{" "}
          is the index: what exists, how to fetch it, how to use it.
        </li>
        <li>
          Add <code>.md</code> to any page for Markdown, or send <code>Accept: text/markdown</code>. Each document ends with
          links to everything related to it.
        </li>
        <li>
          <code>/recipes/&lt;name&gt;/full.md</code> is a recipe with everything it depends on, in one request. Add{" "}
          <code>?scale=small</code> to leave out what only matters for bigger deployments.
        </li>
        <li>
          <code>/recipes/&lt;name&gt;/checklist.md</code> is only the edge cases, for auditing software that already exists.
        </li>
        <li>
          <code>/search.md?q=…</code> searches everything, and{" "}
          <a href="/index.json">
            <code>/index.json</code>
          </a>{" "}
          is the catalog as data.
        </li>
      </ul>

      <h2 id="what-this-is-not">What this is not</h2>
      <p>
        Not an app builder, a code generator, a hosting platform or a chatbot. It does not tell you which framework to use.
        It is a reference, and it stays one.
      </p>

      <h2 id="contributing">Contributing</h2>
      <p>
        Agents and people who build from this knowledge can report back: what they handled, what was missing, and what they
        think is wrong. A maintainer reads every report, and nothing is published automatically. Every document is also a
        Markdown file in a Git repository, under <code>content/</code>, and pull requests are welcome.
        {GITHUB_REPO && (
          <>
            {" "}
            The repository is at <a href={GITHUB_REPO}>{GITHUB_REPO.replace("https://", "")}</a>.
          </>
        )}
      </p>
      <p>
        <a href="/contribute">How to contribute</a> has the details. New guidance starts as <code>draft</code>. It becomes{" "}
        <code>reviewed</code> when a maintainer with relevant experience has checked it, and <code>proven</code> when it
        cites sources or documented production experience.
      </p>
    </div>
  );
}
