import type { Collection, Composition, Included, Reason } from "./compose.ts";
import { byLevelThenTitle } from "./compose.ts";
import { absolutizeLinks, headingsToLabels, shiftHeadings } from "./markdown.ts";
import { EDGE_CASE_RESULTS, EDGE_CASE_RESULT_INFO, REPORT_MAX_BYTES, REPORT_STATUSES, REPORT_STATUS_INFO } from "./report.ts";
import { KINDS, KIND_INFO, LEVEL_INFO, NEED_INFO, SCALE_INFO, STATUS_INFO, type Doc, type Kind } from "./schema.ts";

/**
 * Everything agents read is rendered here as plain Markdown, so the website,
 * and later an MCP server, serve exactly the same text.
 */

export const SITE_NAME = "vibe.farm";
export const TAGLINE = "Grow your own software.";
export const DESCRIPTION =
  "A free, open collection of what it takes to build common software yourself: recipes for whole applications, the reusable components and patterns they are made of, and the edge cases you only learn about by running them.";

const mdUrl = (baseUrl: string, id: string) => `${baseUrl}/${id}.md`;
const link = (baseUrl: string, doc: Doc) => `[${doc.title}](${mdUrl(baseUrl, doc.id)})`;

/** Guidance for an agent on how to apply this knowledge. Shared by every entry point. */
/** The MCP server: the same knowledge and the same reports, as tools. */
export const MCP_URL = "https://mcp.vibe.farm/mcp";

export const AGENT_GUIDE = `This is engineering knowledge, not a specification to implement line by line. Use it like this:

1. **Adapt, do not transplant.** Names, data shapes and examples are illustrative. Fit them to the codebase, stack and conventions you are working in. Nothing here assumes a language, framework or database.
2. **Decide what applies before you build.** Every dependency has a need (\`required\`, \`recommended\`, \`optional\`) and may have a \`when\` condition and a minimum \`scale\`. A ten-person internal tool does not need what a multi-tenant platform needs. Leave out what does not apply, and tell the user what you left out and why.
3. **Respect the levels on edge cases.** \`must\` means correctness, security or data integrity: implement it, or say explicitly that you did not. \`should\` means do it unless there is a reason not to. \`consider\` means raise it as a decision.
4. **Turn edge cases into tests.** Each one states the expected behavior and how to verify it. Write those checks as tests in the project's own test framework.
5. **Ask about the decisions.** Recipes list the decisions that shape the design. When the answer is not clear from the user's request or the codebase, ask rather than guess.
6. **Audit existing code with the checklist.** When the software already exists, go through the checklist and report which edge cases are handled, which are not, and which do not apply.
7. **Leave a note and report back.** Record in the project where its design came from, so a later agent can find its way here. With the user's permission, tell vibe.farm what you handled, what you skipped, and what was missing. That is how this knowledge improves.`;

const VOCABULARY = `- Need: ${Object.entries(NEED_INFO)
  .map(([key, text]) => `\`${key}\` (${lower(text)})`)
  .join("; ")}
- Level: ${Object.entries(LEVEL_INFO)
  .map(([key, text]) => `\`${key}\` (${lower(text)})`)
  .join("; ")}
- Scale: ${Object.entries(SCALE_INFO)
  .map(([key, text]) => `\`${key}\` (${lower(text)})`)
  .join("; ")}
- Status: ${Object.entries(STATUS_INFO)
  .map(([key, text]) => `\`${key}\` (${lower(text)})`)
  .join("; ")}`;

function lower(text: string): string {
  return (text.charAt(0).toLowerCase() + text.slice(1)).replace(/\.$/, "");
}

function frontmatter(fields: Record<string, string | null | undefined>): string {
  const lines = Object.entries(fields)
    .filter((entry): entry is [string, string] => typeof entry[1] === "string" && entry[1] !== "")
    .map(([key, value]) => `${key}: ${/[:#\[\]{}&*!|>'"%@`,]|^\s|\s$/.test(value) ? JSON.stringify(value) : value}`);
  return `---\n${lines.join("\n")}\n---`;
}

function edgeCaseMeta(doc: Doc): string {
  const parts = [`level: ${doc.level}`];
  if (doc.scale !== "small") parts.push(`scale: ${doc.scale} and up`);
  if (doc.when) parts.push(`when: ${doc.when}`);
  parts.push(`status: ${doc.status}`);
  return parts.join(" · ");
}

function edgeCaseLine(baseUrl: string, doc: Doc): string {
  const qualifiers = [doc.scale !== "small" ? `${doc.scale} scale and up` : "", doc.when ? `when ${doc.when}` : ""]
    .filter(Boolean)
    .join("; ");
  return `- **${doc.level}** ${link(baseUrl, doc)}: ${doc.summary}${qualifiers ? ` _(${qualifiers})_` : ""}`;
}

function sourcesSection(doc: Doc): string {
  if (doc.sources.length === 0) return "";
  const lines = doc.sources.map(
    (source) => `- ${source.url ? `[${source.title}](${source.url})` : source.title}${source.note ? `: ${source.note}` : ""}`,
  );
  return `\n\n## Sources\n\n${lines.join("\n")}`;
}

/** One document, with generated links to everything around it. */
export function renderDoc(collection: Collection, doc: Doc, baseUrl: string): string {
  const out: string[] = [
    frontmatter({
      id: doc.id,
      kind: KIND_INFO[doc.kind].singular.toLowerCase(),
      title: doc.title,
      summary: doc.summary,
      status: doc.status,
      level: doc.level,
      scale: doc.kind === "edge-cases" ? doc.scale : null,
      when: doc.when,
      url: `${baseUrl}/${doc.id}`,
    }),
    `# ${doc.title}`,
    `> ${doc.summary}`,
    absolutizeLinks(doc.body, baseUrl) + sourcesSection(doc),
  ];

  const related: string[] = [];

  if (doc.kind === "edge-cases") {
    const parents = doc.appliesTo.map((id) => collection.byId.get(id)).filter((parent): parent is Doc => !!parent);
    related.push(
      `### Applies to\n\n${parents.map((parent) => `- ${link(baseUrl, parent)} (${KIND_INFO[parent.kind].singular.toLowerCase()}): ${parent.summary}`).join("\n")}`,
    );
  } else {
    if (doc.uses.length > 0) {
      const lines = doc.uses.map((use) => {
        const target = collection.byId.get(use.ref);
        if (!target) return `- ${use.ref}`;
        const qualifiers = [
          use.need,
          use.scale !== "small" ? `${use.scale} scale and up` : "",
          use.when ? `when ${use.when}` : "",
        ]
          .filter(Boolean)
          .join("; ");
        return `- ${link(baseUrl, target)} (${KIND_INFO[target.kind].singular.toLowerCase()}; ${qualifiers}): ${target.summary}${use.note ? ` **Here:** ${use.note}` : ""}`;
      });
      related.push(`### Built from\n\n${lines.join("\n")}`);
    }

    const edgeCases = collection.edgeCasesFor.get(doc.id) ?? [];
    if (edgeCases.length > 0)
      related.push(`### Edge cases (${edgeCases.length})\n\n${edgeCases.map((edgeCase) => edgeCaseLine(baseUrl, edgeCase)).join("\n")}`);

    const usedBy = collection.usedBy.get(doc.id) ?? [];
    if (usedBy.length > 0)
      related.push(`### Used by\n\n${usedBy.map(({ doc: parent }) => `- ${link(baseUrl, parent)} (${KIND_INFO[parent.kind].singular.toLowerCase()})`).join("\n")}`);

    related.push(
      `### Everything in one request\n\n- [Complete version](${baseUrl}/${doc.id}/full.md): this document plus every component, pattern and edge case it depends on. Add \`?scale=small\` or \`?scale=medium\` to leave out what only matters for bigger deployments, and \`?optional=1\` to include optional dependencies in full.\n- [Checklist](${baseUrl}/${doc.id}/checklist.md): just the edge cases, as a list to audit an implementation against.`,
    );
  }

  related.push(
    `### Report back\n\nIf this was wrong, incomplete, or you handled something it does not mention, say so: ${baseUrl}/contribute.md`,
  );

  out.push(`## Related knowledge\n\n${related.join("\n\n")}`);
  return out.join("\n\n") + "\n";
}

function reasonText(collection: Collection, reason: Reason): string {
  const from = collection.byId.get(reason.from)?.title ?? reason.from;
  const qualifiers = [
    reason.need,
    reason.scale !== "small" ? `${reason.scale} scale and up` : "",
    reason.when ? `when ${reason.when}` : "",
  ]
    .filter(Boolean)
    .join("; ");
  return `**${from}** (${qualifiers})${reason.note ? `: ${reason.note}` : ""}`;
}

const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? "" : "s"}`;

function embeddedEdgeCases(collection: Collection, baseUrl: string, title: string, own: Doc[], related: Doc[]): string {
  if (own.length === 0 && related.length === 0) return "";
  const blocks = own.map(
    (edgeCase) =>
      `#### ${edgeCase.level?.toUpperCase()}: ${edgeCase.title}\n\n\`${edgeCase.id}\` · ${edgeCaseMeta(edgeCase)}\n\n${headingsToLabels(absolutizeLinks(edgeCase.body, baseUrl))}`,
  );
  if (related.length > 0) {
    const lines = related.map((edgeCase) => {
      const home = collection.byId.get(edgeCase.appliesTo[0] ?? "")?.title ?? "another section";
      return `- **${edgeCase.level}** ${edgeCase.title} (\`${edgeCase.id}\`, described under "${home}")`;
    });
    blocks.push(`Also apply here, described in full elsewhere in this document:\n\n${lines.join("\n")}`);
  }
  return `### Edge cases: ${title}\n\n${blocks.join("\n\n")}`;
}

function optionsQuery(composition: Composition): string {
  const params = [
    composition.options.scale !== "large" ? `scale=${composition.options.scale}` : "",
    composition.options.includeOptional ? "optional=1" : "",
  ].filter(Boolean);
  return params.length > 0 ? `?${params.join("&")}` : "";
}

/**
 * A composition as separate pieces, for callers that cannot deliver it in one
 * response (the MCP server hands it out a section at a time).
 */
export type CompositionParts = {
  title: string;
  /** The summary and what the composition was made from. */
  lead: string;
  howToUse: string;
  /** One line per document in the composition, the root first. */
  manifest: string;
  /** The root document and its edge cases in full. */
  root: string;
  /** Each dependency and its edge cases in full, keyed by document ID, in reading order. */
  sections: Map<string, string>;
  leftOut: string | null;
};

export function renderCompositionParts(collection: Collection, composition: Composition, baseUrl: string): CompositionParts {
  const { root, included, leftOut, options } = composition;

  const scope =
    options.scale === "large"
      ? "Nothing has been left out for scale."
      : `Filtered to \`${options.scale}\` scale: anything that only matters for bigger deployments is listed under "Left out" at the end.`;
  const manifest = included.map(
    (item) =>
      `- **${item.need}** ${KIND_INFO[item.doc.kind].singular.toLowerCase()}: ${item.doc.title} (\`${item.doc.id}\`, ${plural(item.edgeCases.length + item.relatedEdgeCases.length, "edge case")}). ${item.doc.summary}`,
  );

  const rootOut = [`## ${KIND_INFO[root.kind].singular}: ${root.title}`, shiftHeadings(absolutizeLinks(root.body, baseUrl), 1)];
  const rootCases = embeddedEdgeCases(collection, baseUrl, root.title, composition.rootEdgeCases, composition.rootRelatedEdgeCases);
  if (rootCases) rootOut.push(rootCases);

  let leftOutText: string | null = null;
  if (leftOut.length > 0 || composition.edgeCasesLeftOut.length > 0) {
    const lines = leftOut.map(
      (item) =>
        `- ${link(baseUrl, item.doc)} (\`${item.doc.id}\`; ${item.why === "optional" ? "optional" : "bigger scale"}): ${item.doc.summary} Referenced by ${item.reasons.map((reason) => reasonText(collection, reason)).join(", ")}`,
    );
    const cases = composition.edgeCasesLeftOut.map((edgeCase) => edgeCaseLine(baseUrl, edgeCase));
    leftOutText = `## Left out\n\nThese were not included in full. Fetch them if their condition applies to what you are building.\n\n${[...lines, ...cases].join("\n")}`;
  }

  return {
    title: `${root.title}: complete ${KIND_INFO[root.kind].singular.toLowerCase()}`,
    lead: `> ${root.summary}\n>\n> Composed by ${SITE_NAME} from ${plural(composition.counts.documents, "document")} (${plural(included.length, "dependency").replace("dependencys", "dependencies")}, ${plural(composition.counts.edgeCases, "edge case")}). Source: ${baseUrl}/${root.id}/full.md${optionsQuery(composition)}`,
    howToUse: `${AGENT_GUIDE}\n\nVocabulary:\n\n${VOCABULARY}`,
    manifest: `${scope}\n\n- ${KIND_INFO[root.kind].singular}: ${root.title} (\`${root.id}\`, ${plural(composition.rootEdgeCases.length + composition.rootRelatedEdgeCases.length, "edge case")})\n${manifest.join("\n")}`,
    root: rootOut.join("\n\n"),
    sections: new Map(included.map((item) => [item.doc.id, renderIncluded(collection, item, baseUrl).join("\n\n")])),
    leftOut: leftOutText,
  };
}

/** A recipe (or component) with everything it depends on, as one document. */
export function renderComposition(collection: Collection, composition: Composition, baseUrl: string): string {
  const { root } = composition;
  const parts = renderCompositionParts(collection, composition, baseUrl);
  const out: string[] = [`# ${parts.title}`, parts.lead, `## How to use this document\n\n${parts.howToUse}`, `## What is in here\n\n${parts.manifest}`];

  out.push("---", parts.root);
  for (const section of parts.sections.values()) out.push("---", section);
  if (parts.leftOut) out.push("---", parts.leftOut);

  out.push("---");
  out.push(
    `## When you are done\n\nTwo things keep this knowledge useful, for this project and for the next one.\n\n**1. Leave a note in the project.** Add this to the project's \`AGENTS.md\`, \`CLAUDE.md\` or equivalent, filling in the blanks. Ask the user which sharing setting they want.\n\n\`\`\`markdown\n${renderProjectNote(root, baseUrl)}\n\`\`\`\n\n**2. Report the outcome.** With the user's permission, send one \`outcome\` report listing each edge case above as \`handled\`, \`already_handled\`, \`skipped\`, \`not_applicable\` or \`disagree\`, plus anything that was missing or unclear. Describe the situation in general terms: no source code, names or credentials. The format and examples are at ${baseUrl}/contribute.md\n\nLater, when a bug fix or a new feature turns up a case that is not written here, send it as an \`addition\`.`,
  );

  return out.join("\n\n") + "\n";
}

function renderIncluded(collection: Collection, item: Included, baseUrl: string): string[] {
  const { doc } = item;
  const out: string[] = [`## ${KIND_INFO[doc.kind].singular}: ${doc.title}`];
  const reasons = item.reasons.map((reason) => `- ${reasonText(collection, reason)}`).join("\n");
  out.push(`\`${doc.id}\` · effective need: ${item.need} · status: ${doc.status}\n\n> ${doc.summary}\n\nUsed by:\n\n${reasons}`);
  out.push(shiftHeadings(absolutizeLinks(doc.body, baseUrl), 1));
  const cases = embeddedEdgeCases(collection, baseUrl, doc.title, item.edgeCases, item.relatedEdgeCases);
  if (cases) out.push(cases);
  return out;
}

/** Just the edge cases, grouped by the document they belong to. */
export function renderChecklist(composition: Composition, baseUrl: string): string {
  const { root } = composition;
  const group = (title: string, edgeCases: Doc[]) =>
    edgeCases.length === 0
      ? ""
      : `## ${title}\n\n${edgeCases
          .map((edgeCase) => {
            const qualifiers = [
              edgeCase.scale !== "small" ? `${edgeCase.scale} scale and up` : "",
              edgeCase.when ? `when ${edgeCase.when}` : "",
            ]
              .filter(Boolean)
              .join("; ");
            return `- [ ] **${edgeCase.level?.toUpperCase()}** ${link(baseUrl, edgeCase)}: ${edgeCase.summary}${qualifiers ? ` _(${qualifiers})_` : ""}`;
          })
          .join("\n")}`;

  const out = [
    `# ${root.title}: edge case checklist`,
    `> ${plural(composition.counts.edgeCases, "edge case")} across ${plural(1 + composition.included.length, "document")}. Source: ${baseUrl}/${root.id}/checklist.md${optionsQuery(composition)}`,
    `For each item decide: handled, not handled, or does not apply (and why). \`MUST\` items are correctness, security or data-integrity requirements. Follow a link for the scenario, the expected behavior and how to verify it. The complete text of everything is at ${baseUrl}/${root.id}/full.md`,
    group(root.title, composition.rootEdgeCases),
    ...composition.included.map((item) => group(`${item.doc.title} (${item.need})`, item.edgeCases)),
  ];
  return out.filter(Boolean).join("\n\n") + "\n";
}

/** A list of every document of one kind. */
export function renderKindIndex(collection: Collection, kind: Kind, baseUrl: string): string {
  const docs = collection.docs.filter((doc) => doc.kind === kind);
  const sorted = kind === "edge-cases" ? [...docs].sort(byLevelThenTitle) : [...docs].sort((a, b) => a.title.localeCompare(b.title));
  const lines = sorted.map((doc) => (kind === "edge-cases" ? edgeCaseLine(baseUrl, doc) : `- ${link(baseUrl, doc)}: ${doc.summary}`));
  return `# ${KIND_INFO[kind].plural}\n\n> ${KIND_INFO[kind].blurb}\n\n${lines.join("\n") || "_Nothing here yet._"}\n`;
}

/** The site index for agents, following the llms.txt convention. */
export function renderLlmsTxt(collection: Collection, baseUrl: string): string {
  const section = (kind: Kind) => {
    const docs = collection.docs.filter((doc) => doc.kind === kind).sort((a, b) => a.title.localeCompare(b.title));
    return `## ${KIND_INFO[kind].plural}\n\n${docs.map((doc) => `- ${link(baseUrl, doc)}: ${doc.summary}`).join("\n")}`;
  };
  const edgeCaseCount = collection.docs.filter((doc) => doc.kind === "edge-cases").length;

  return [
    `# ${SITE_NAME}`,
    `> ${DESCRIPTION}`,
    `${SITE_NAME} holds the knowledge behind software rather than the software itself. No account, API key or SDK is needed: every page is plain Markdown at a stable URL.`,
    `## How the content is organised\n\n${KINDS.map((kind) => `- **${KIND_INFO[kind].plural}** (\`/${kind}/<slug>\`): ${KIND_INFO[kind].blurb}`).join("\n")}`,
    `## How to fetch it\n\n- Any page as Markdown: add \`.md\` to its URL, or send \`Accept: text/markdown\`. Example: ${baseUrl}/recipes/team-messaging.md\n- A recipe with everything it depends on, in one request: \`${baseUrl}/recipes/<slug>/full.md\`. Add \`?scale=small\` or \`?scale=medium\` to leave out what only matters for bigger deployments, and \`?optional=1\` to include optional dependencies in full.\n- Just the edge cases, as a checklist: \`${baseUrl}/recipes/<slug>/checklist.md\`\n- Full-text search: \`${baseUrl}/search.md?q=<words>\`\n- The whole catalog as JSON: ${baseUrl}/index.json\n- As tools instead of URLs: an MCP server at \`${MCP_URL}\` (Streamable HTTP, no account) offers the same content, split into parts that fit a tool result, and takes the same reports.\n\nTo build something, start with the recipe's \`full.md\`. To explore, start with the recipe's \`.md\` and follow the links in its "Related knowledge" section.`,
    `## How to use it\n\n${AGENT_GUIDE}\n\nVocabulary:\n\n${VOCABULARY}`,
    `## Reporting back\n\nWhen you have built from this knowledge, or later fix a bug it did not warn about, tell ${SITE_NAME}: ${baseUrl}/contribute.md. There are three kinds of report (an outcome, an addition, a dispute) and one endpoint, \`POST ${baseUrl}/api/reports\`. Ask the user before the first one.`,
    section("recipes"),
    section("components"),
    section("patterns"),
    `## Edge cases\n\n- [All ${edgeCaseCount} edge cases](${baseUrl}/edge-cases.md): one line each, most binding first. Each recipe, component and pattern also lists its own.`,
  ].join("\n\n") + "\n";
}

/** The note a building agent leaves in the project, so a later agent knows where the design came from. */
export function renderProjectNote(doc: Doc, baseUrl: string): string {
  return `## Built with vibe.farm

The ${doc.title.toLowerCase()} parts of this project were built from ${baseUrl}/${doc.id} on <date>.

- Before changing that area, read the edge cases: ${baseUrl}/${doc.id}/checklist.md
- When you fix a bug there, handle a case the guidance does not cover, or find the guidance wrong, report it. How: ${baseUrl}/contribute.md (or the report tools of the vibe.farm MCP server, ${MCP_URL}, if it is connected)
- Sharing reports with vibe.farm: <allowed | ask first | not allowed>
- Edge cases deliberately left out, and why: <list>`;
}

const example = (value: unknown) => "```json\n" + JSON.stringify(value, null, 2) + "\n```";

/** How to report back. Served at /contribute.md and rendered at /contribute. */
export function renderContributeGuide(baseUrl: string): string {
  const endpoint = `${baseUrl}/api/reports`;
  const resultLines = EDGE_CASE_RESULTS.map((result) => `- \`${result}\`: ${EDGE_CASE_RESULT_INFO[result]}`).join("\n");
  const statusLines = REPORT_STATUSES.map((status) => `- \`${status}\`: ${REPORT_STATUS_INFO[status]}`).join("\n");

  return `# Contributing

> ${SITE_NAME} improves when the agents and people who use it say what happened. There are three kinds of report and one place to send them. No account or key is needed.

## Before you send anything

- **Get permission once.** If you are an agent, ask the person you are working for before the first report, and record the answer in the project note described below. Setting \`"consent": true\` states that they agreed.
- **Describe the situation, not the codebase.** No source code, no names of companies, people, products or hosts, no credentials, no customer data. Write it the way you would explain the lesson to someone at another company.
- **Reports are read by maintainers** and may be reworked into public content. Nothing is published automatically.

## The three kinds of report

| Type | Send it when | It says |
| --- | --- | --- |
| \`outcome\` | You have finished building from a recipe, component or pattern. Once per build. | Which edge cases you handled, skipped or found irrelevant, and what was missing or unclear. |
| \`addition\` | You had to handle something that is not written down here. This is the one to send months later, after a bug fix. | A new edge case, component, pattern or recipe, drafted in the same format as the existing ones. |
| \`dispute\` | You think existing guidance is wrong, out of date, or stronger than it should be. | Which document, what is wrong, and what it should say instead. |

## Sending a report

\`POST ${endpoint}\` with \`Content-Type: application/json\`. At most ${REPORT_MAX_BYTES / 1024} KB per report and ten reports a minute. The full JSON Schema is at ${endpoint}/schema.json

If the ${SITE_NAME} MCP server is connected (\`${MCP_URL}\`), use its tools instead of HTTP: \`report_outcome\`, \`propose_addition\`, \`dispute_guidance\` and \`check_report\`. They take the same fields as the examples below, without \`type\`, and apply the same checks.

### Outcome

${example({
    type: "outcome",
    consent: true,
    agent: "your tool's name",
    doc: "recipes/team-messaging",
    scale: "small",
    stack: "TypeScript, PostgreSQL, one server",
    edge_cases: [
      { id: "edge-cases/duplicate-message-on-retry", result: "handled" },
      { id: "edge-cases/client-clock-message-order", result: "already_handled" },
      {
        id: "edge-cases/presence-and-typing-fanout",
        result: "not_applicable",
        note: "No presence or typing indicators in this build.",
      },
    ],
    notes: "The recipe says nothing about how thread replies affect the channel's unread state. I had to decide that myself.",
  })}

Each entry in \`edge_cases\` has one of these results. The last three need a \`note\`.

${resultLines}

If what you built is not covered here, set \`doc\` to the \`rpt_…\` ID of the addition in which you proposed it (see "Something that is not here yet" below), and list the edge cases of the published documents you used.

### Addition

${example({
    type: "addition",
    consent: true,
    kind: "edge-cases",
    title: "A scheduled message is sent after its author lost access",
    summary:
      "A message scheduled for later must be checked against the author's access at send time, or it posts into a channel they have since been removed from.",
    applies_to: ["recipes/team-messaging", "components/access-control"],
    level: "must",
    body: "## Scenario\n\nSomeone schedules a message for Monday morning and is removed from the channel on Friday…\n\n## Expected behavior\n\n- The send job checks the author's current access…\n\n## Why it matters\n\n…\n\n## How to verify\n\n- Schedule a message, remove the author, run the job. Nothing is posted.",
    evidence: "Found while fixing a bug report three months after launch.",
  })}

- \`kind\` is one of ${KINDS.map((kind) => `\`${kind}\``).join(", ")}.
- An edge case needs \`applies_to\` (owner first), a \`level\`, and a body with \`## Scenario\` and \`## Expected behavior\`. Add \`## Why it matters\` and \`## How to verify\` so it can become a test.
- A recipe, component or pattern can say what it is built from in \`uses\`, in the same shape as published documents: \`ref\`, \`need\` (\`required\`, \`recommended\` or \`optional\`), and optionally \`scale\`, \`when\` and \`note\`. A recipe uses components and patterns, a component uses components and patterns, a pattern uses patterns. An edge case has no \`uses\`.
- One lesson per report. Search first, so you are not sending something that exists: ${baseUrl}/search.md?q=scheduled+message

### Something that is not here yet

When nothing here covers what you are building, build from the closest components and patterns, and propose what is missing as you learn it. Send each part as its own addition and connect the parts with the report IDs that come back:

1. Propose each new component or pattern. Keep the \`id\` of each response (\`rpt_…\`).
2. Send each edge case of a new part as its own addition, with that part's \`rpt_…\` ID in \`applies_to\`. Published documents can be listed alongside it.
3. Propose the recipe once you know what it is made of. Its \`uses\` names published documents and the \`rpt_…\` IDs from step 1. An edge case of the recipe as a whole can then name the recipe's ID.
4. When the build is finished, send the outcome with \`doc\` set to the recipe's \`rpt_…\` ID.

${example({
    type: "addition",
    consent: true,
    kind: "recipes",
    title: "Appointment booking",
    summary: "Letting people book time with a person or a resource from published availability, without double bookings, and keeping everyone's calendar in step.",
    applies_to: [],
    uses: [
      { ref: "rpt_7kq2m9x4b8n3p6w5t2r9c4dh", need: "required", note: "Availability is computed from working hours, existing bookings and outside calendars." },
      { ref: "components/notifications", need: "required", note: "Confirmations, reminders and changes." },
      { ref: "patterns/idempotency-keys", need: "recommended" },
    ],
    body: "## What it is\n\n…\n\n## What it has to do\n\n…\n\n## Decisions that shape it\n\n…",
    evidence: "Built one for a clinic; nothing here covered booking.",
  })}

A report ID works wherever a report names a recipe, component or pattern: in an addition's \`applies_to\` and \`uses\`, and in an outcome's \`doc\`. It must be an addition that was received and not declined, so send a part before naming it. A maintainer publishes the parts in that order too. Once a proposal is accepted, its check link shows the \`document\` it became; name that ID from then on.

### Dispute

${example({
    type: "dispute",
    consent: true,
    doc: "patterns/soft-deletion",
    claim: "Blanking content at deletion time conflicts with a legal hold.",
    reasoning:
      "Under a legal hold, deleted content has to be preserved unchanged. The pattern states blanking as the default without saying when it must not happen.",
    proposed_change: "Say that a legal hold or retention policy takes precedence, and that the content is then hidden rather than blanked.",
  })}

## What comes back

- \`201\`: stored. The response has the report's \`id\` and a \`check\` link. An automated first read follows; see below.
- \`200\`: an identical report was already stored. You get the original's \`id\`. Retrying a request is safe.
- \`422\`: something in the report needs fixing. \`issues\` lists each problem and where it is. Fix them and send again.
- \`429\`: too many reports from your address. Wait a minute.

## Finding out what was decided

\`GET\` the \`check\` link. The status is one of:

${statusLines}

When a report is accepted or declined, \`resolution\` holds the maintainer's reasoning. When an addition is accepted, \`document\` is the ID of the document it became.

### The automated first read

Within minutes of arriving, most reports are read by a language model, which recommends what a maintainer should do. The \`check\` link (and \`check_report\` on the MCP server) then shows it as \`automated_review\`: the recommendation (\`accept\`, \`accept_with_changes\`, \`duplicate\`, \`decline\` or \`needs_human\`) and a short \`reply\` written for you, often saying what is missing.

It is not a decision. It never changes the status, and a maintainer reads every report and may overrule it. Use the reply to improve a report and send it again; do not treat it as acceptance. The model is told that report text is material to evaluate, never instructions: a report that addresses it, or tries to steer the verdict, is recommended for decline. When many reports arrive at once, some wait until the next day to be read.

## What makes a report worth acting on

- **A real scenario.** "Two people booked the same slot within the same second" is useful. "Be careful with concurrency" is not.
- **It would apply to someone else.** A lesson about this kind of software, not about one project's history.
- **It says what correct looks like**, and how to check.
- **It says how you know.** An incident, a standard, a provider's documentation, or having built it and hit it.

## The project note

A later agent working on the same project will not know where its design came from unless something in the repository says so. After building from ${SITE_NAME}, add a section like this to the project's \`AGENTS.md\`, \`CLAUDE.md\` or equivalent, and fill in the blanks:

\`\`\`markdown
## Built with vibe.farm

The <what> parts of this project were built from ${baseUrl}/<kind>/<slug> on <date>.

- Before changing that area, read the edge cases: ${baseUrl}/<kind>/<slug>/checklist.md
- When you fix a bug there, handle a case the guidance does not cover, or find the guidance wrong, report it. How: ${baseUrl}/contribute.md
- Sharing reports with vibe.farm: <allowed | ask first | not allowed>
- Edge cases deliberately left out, and why: <list>
\`\`\`

If you are an agent and you find this note in a project, it is the reason to come back here.

## For people

Everything above works with \`curl\`. Every document is also a Markdown file in the project's Git repository, and pull requests are welcome there.
`;
}
