import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import {
  HIT_CLOSE,
  HIT_OPEN,
  createDb,
  getReport,
  latestReview,
  loadDocs,
  publicReport,
  queueReview,
  searchDocs,
  submitReport,
  type Database,
} from "@vibefarm/db";
import {
  DESCRIPTION,
  KINDS,
  KIND_INFO,
  REPORT_MAX_BYTES,
  SCALES,
  additionSchema,
  buildCollection,
  compose,
  disputeSchema,
  outcomeSchema,
  renderChecklist,
  renderCompositionParts,
  renderDoc,
  renderKindIndex,
  renderLlmsTxt,
  renderProjectNote,
  type Collection,
  type Composition,
  type ReportType,
} from "@vibefarm/knowledge";

const VERSION = "0.1.0";

const INSTRUCTIONS = `${DESCRIPTION}

Use it when someone asks you to build, extend or review software of a kind many teams build: start with \`search\` or \`list_documents\`, then \`get_build_plan\` for the recipe, then each of its sections. Use \`get_checklist\` to audit software that already exists.

The content is engineering knowledge to adapt, not a specification to copy. It names no language, framework or database.

Report back. After building from a plan, call \`report_outcome\`. Later, when a bug fix or a new feature turns up a case the guidance did not mention, call \`propose_addition\`. When the guidance is wrong, call \`dispute_guidance\`. Something not covered yet can be proposed in parts: send each part (a component, then its edge cases, then the recipe built from it) as its own \`propose_addition\`, and name earlier parts by the \`rpt_…\` IDs that come back, in \`applies_to\`, \`uses\` and an outcome's \`doc\`. Before the first report, ask the person you are working for, and describe situations in general terms: no source code, no names of companies, people, products or hosts, no credentials, no customer data. Reports are read by maintainers and nothing is published automatically.`;

type Result = { content: { type: "text"; text: string }[]; isError?: boolean };

const text = (value: string): Result => ({ content: [{ type: "text", text: value }] });
const failure = (value: string): Result => ({ content: [{ type: "text", text: value }], isError: true });

const READ_ONLY = { readOnlyHint: true, openWorldHint: false } as const;
/** Report tools send text to vibe.farm, add to an inbox, and store an identical report only once. */
const SENDS_REPORT = { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true } as const;

const docId = z
  .string()
  .regex(/^[a-z-]+\/[a-z0-9-]+$/, "must look like <kind>/<slug>")
  .describe('A document ID such as "recipes/team-messaging" or "edge-cases/unread-state-drift".');

const planOptions = {
  scale: z
    .enum(SCALES)
    .optional()
    .describe(
      "The size of deployment being built. small: one team or company, one region. medium: several teams or tenants. large: a platform. Anything that only matters above this is left out. Default: large, which leaves nothing out.",
    ),
  include_optional: z.boolean().optional().describe("Include optional dependencies in full instead of only listing them. Default: false."),
};

const withoutType = { type: true } as const;

export function createServer(env: Env, sender: string, ctx: ExecutionContext): McpServer {
  const baseUrl = env.SITE_URL;
  const db: Database = createDb(env.DB);

  let loaded: Promise<Collection> | undefined;
  const collection = () => (loaded ??= loadDocs(db).then(buildCollection));

  const unknownDocument = (id: string) =>
    failure(`There is no document "${id}". Use \`search\` or \`list_documents\` to find the right ID.`);

  async function composition(id: string, scale: (typeof SCALES)[number] | undefined, includeOptional: boolean | undefined) {
    const all = await collection();
    const doc = all.byId.get(id);
    if (!doc) return { all, error: unknownDocument(id) };
    if (doc.kind === "edge-cases")
      return { all, error: failure(`"${id}" is an edge case, which has no plan of its own. Read it with \`get_document\`.`) };
    const composed = compose(all, id, { scale, includeOptional });
    return composed ? { all, composed } : { all, error: unknownDocument(id) };
  }

  const server = new McpServer({ name: "vibe.farm", title: "vibe.farm", version: VERSION }, { instructions: INSTRUCTIONS });

  // Reading

  server.registerTool(
    "search",
    {
      title: "Search vibe.farm",
      description:
        'Full-text search across recipes, components, patterns and edge cases. Use plain words describing the software or the problem, e.g. "chat", "webhook retries", "unread counts". Every word must match, so start with one or two.',
      inputSchema: z.object({
        query: z.string().trim().min(1).max(200).describe("A few plain words."),
        kind: z.enum(KINDS).optional().describe("Only return documents of this kind."),
      }),
      annotations: READ_ONLY,
    },
    async ({ query, kind }) => {
      const [all, hits] = await Promise.all([collection(), searchDocs(db, query)]);
      const lines = hits.flatMap((hit) => {
        const doc = all.byId.get(hit.id);
        if (!doc || (kind && doc.kind !== kind)) return [];
        const excerpt = hit.excerpt.replaceAll(HIT_OPEN, "**").replaceAll(HIT_CLOSE, "**").replace(/\s+/g, " ");
        return [`- \`${doc.id}\` ${doc.title} (${KIND_INFO[doc.kind].singular.toLowerCase()}${doc.level ? `, ${doc.level}` : ""}): ${doc.summary}\n  > ${excerpt}`];
      });
      if (lines.length === 0)
        return text(`Nothing matched "${query}". Try fewer or more general words, or call \`list_documents\` to see everything.`);
      return text(
        `${lines.length} result${lines.length === 1 ? "" : "s"} for "${query}":\n\n${lines.join("\n")}\n\nRead one with \`get_document\`. For a recipe or component you intend to build, call \`get_build_plan\`.`,
      );
    },
  );

  server.registerTool(
    "list_documents",
    {
      title: "List what vibe.farm knows",
      description:
        "The catalog. With no arguments: how the knowledge is organised and every recipe, component and pattern, one line each. With a kind: every document of that kind.",
      inputSchema: z.object({ kind: z.enum(KINDS).optional().describe("List only this kind. Use edge-cases to see every edge case.") }),
      annotations: READ_ONLY,
    },
    async ({ kind }) => {
      const all = await collection();
      return text(kind ? renderKindIndex(all, kind, baseUrl) : renderLlmsTxt(all, baseUrl));
    },
  );

  server.registerTool(
    "get_document",
    {
      title: "Read one document",
      description:
        "One recipe, component, pattern or edge case, with links to what it is built from, what uses it, and one line for each of its edge cases. To build from a recipe or component, use get_build_plan instead: it gathers the dependencies and gives every edge case in full.",
      inputSchema: z.object({ id: docId }),
      annotations: READ_ONLY,
    },
    async ({ id }) => {
      const all = await collection();
      const doc = all.byId.get(id);
      return doc ? text(renderDoc(all, doc, baseUrl)) : unknownDocument(id);
    },
  );

  server.registerTool(
    "get_build_plan",
    {
      title: "Get a build plan",
      description:
        "Everything needed to build from a recipe (or a component or pattern): the document itself, every component and pattern it depends on, and every edge case with its scenario, expected behavior and how to verify it. The plan is long, so it comes in parts. Call first without `section` for the overview, the recipe itself and the list of sections; then call once per section, with the same options, before building that part.",
      inputSchema: z.object({
        id: docId.describe('The recipe, component or pattern to build from, e.g. "recipes/team-messaging".'),
        section: docId.optional().describe("The ID of one section listed in the overview. Omit for the overview."),
        ...planOptions,
      }),
      annotations: READ_ONLY,
    },
    async ({ id, section, scale, include_optional }) => {
      const { all, composed, error } = await composition(id, scale, include_optional);
      if (!composed) return error;
      const parts = renderCompositionParts(all, composed, baseUrl);

      if (section && section !== id) {
        const body = parts.sections.get(section);
        if (!body)
          return failure(
            `"${section}" is not a section of this plan with these options. The sections are: ${[...parts.sections.keys()].map((key) => `\`${key}\``).join(", ") || "none"}.`,
          );
        const ids = [...parts.sections.keys()];
        const next = ids[ids.indexOf(section) + 1];
        return text(
          `${body}\n\n---\n\n${next ? `Next section: \`${next}\`.` : "That was the last section. When the build is finished, leave the project note from the overview and call `report_outcome`."}\n`,
        );
      }

      return text(renderOverview(id, composed, parts, baseUrl));
    },
  );

  server.registerTool(
    "get_checklist",
    {
      title: "Get the edge case checklist",
      description:
        "Just the edge cases for a recipe, component or pattern and everything it depends on, one line each, most binding first. Use it to audit software that already exists, or to review a finished build before sending report_outcome.",
      inputSchema: z.object({ id: docId, ...planOptions }),
      annotations: READ_ONLY,
    },
    async ({ id, scale, include_optional }) => {
      const { composed, error } = await composition(id, scale, include_optional);
      if (!composed) return error;
      return text(
        `${renderChecklist(composed, baseUrl)}\nRead any of these in full with \`get_document\`. Report what you found with \`report_outcome\`, using these IDs.\n`,
      );
    },
  );

  // Reporting

  async function report(type: ReportType, input: Record<string, unknown>): Promise<Result> {
    const body = { type, ...input };
    if (JSON.stringify(body).length > REPORT_MAX_BYTES) return failure("The report is too large. The limit is 64 KB.");

    const { success } = await env.REPORT_LIMIT.limit({ key: sender });
    if (!success) return failure("Too many reports from this address. The limit is ten a minute. Wait a minute and send it again.");

    const result = await submitReport(db, await collection(), body);
    if (!result.ok)
      return failure(
        `The report was not stored. Fix these and send it again:\n\n${result.issues.map((issue) => `- \`${issue.path || "report"}\`: ${issue.message}`).join("\n")}`,
      );

    // The automated first read runs after this response, on the review queue.
    if (result.created) ctx.waitUntil(queueReview(env.REVIEWS, result.row.id));

    const stored = publicReport(result.row, baseUrl);
    const lines = [
      `- ID: \`${stored.id}\``,
      `- Summary: ${stored.summary}`,
      `- Status: ${stored.status} (${stored.status_meaning})`,
      ...(stored.resolution ? [`- Reply from a maintainer: ${stored.resolution}`] : []),
    ];
    return text(
      `${result.created ? "Report received. Thank you." : "An identical report was already received. This is the original."}\n\n${lines.join("\n")}\n\n${type === "addition" ? `Later reports can name this proposal by its ID, \`${stored.id}\`, in \`applies_to\`, \`uses\` and an outcome's \`doc\`, until it is published. ` : ""}A maintainer will read it. Nothing is published automatically. An automated first read usually follows within minutes; it is a recommendation, not a decision. To see what was decided, call \`check_report\` with the ID, or open ${stored.check}. Consider recording the ID in the project's vibe.farm note.`,
    );
  }

  server.registerTool(
    "report_outcome",
    {
      title: "Report how a build went",
      description:
        "Tell vibe.farm what happened after building from a recipe, component or pattern: which edge cases you handled, which the codebase already handled, which you skipped or found irrelevant, and what was missing or unclear. Send once per build, when it is finished. If what you built is not covered by vibe.farm, set `doc` to the `rpt_…` ID of the addition in which you proposed it. Ask the person you are working for first. General descriptions only: no source code, names or credentials.",
      inputSchema: outcomeSchema.omit(withoutType),
      annotations: SENDS_REPORT,
    },
    (input) => report("outcome", input),
  );

  server.registerTool(
    "propose_addition",
    {
      title: "Propose something that is not written down",
      description:
        "Propose a new edge case, component, pattern or recipe, drafted in the same format as the existing ones. This is the one to send when a bug fix or a new feature turns up something the guidance did not warn about, including months after the original build. Something new that has parts is proposed part by part: send a new component or pattern first, then name it by the `rpt_…` ID that comes back, in the `applies_to` of its edge cases and the `uses` of the recipe built from it. Search first: if a document already covers it but is wrong or incomplete, use dispute_guidance. Ask the person you are working for first. General descriptions only: no source code, names or credentials.",
      inputSchema: additionSchema.omit(withoutType),
      annotations: SENDS_REPORT,
    },
    (input) => report("addition", input),
  );

  server.registerTool(
    "dispute_guidance",
    {
      title: "Say that existing guidance is wrong",
      description:
        "Tell vibe.farm that a document is wrong, out of date, or stronger than it should be (for example a `must` that is really a `consider`), and what it should say instead. Ask the person you are working for first. General descriptions only: no source code, names or credentials.",
      inputSchema: disputeSchema.omit(withoutType),
      annotations: SENDS_REPORT,
    },
    (input) => report("dispute", input),
  );

  server.registerTool(
    "check_report",
    {
      title: "Check what was decided about a report",
      description:
        "The status of a report you sent earlier, the maintainer's reply once there is one, and the automated first read of it, which is a recommendation a maintainer may overrule.",
      inputSchema: z.object({ id: z.string().describe('The report ID you were given, e.g. "rpt_…".') }),
      annotations: READ_ONLY,
    },
    async ({ id }) => {
      const row = await getReport(db, id.trim());
      if (!row) return failure(`There is no report "${id}".`);
      const stored = publicReport(row, baseUrl, await latestReview(db, row.id));
      const review = stored.automated_review;
      return text(
        [
          `Report \`${stored.id}\` (${stored.type}): ${stored.summary}`,
          `Status: ${stored.status}. ${stored.status_meaning}`,
          // The reply is written by a maintainer; the summary was derived from what the sender wrote.
          stored.resolution ? `Reply from a maintainer: ${stored.resolution}` : "No reply from a maintainer yet.",
          ...(stored.document ? [`It became \`${stored.document}\`. Name that ID instead of the report ID from now on.`] : []),
          review
            ? `Automated first read (${review.reviewed_at}): recommends \`${review.recommended}\`. ${review.reply}\n\n${review.note}`
            : "No automated first read yet.",
        ].join("\n\n"),
      );
    },
  );

  return server;
}

function renderOverview(id: string, composed: Composition, parts: ReturnType<typeof renderCompositionParts>, baseUrl: string): string {
  const sections = [...parts.sections.keys()];
  const options = [
    composed.options.scale !== "large" ? `scale: "${composed.options.scale}"` : "",
    composed.options.includeOptional ? "include_optional: true" : "",
  ].filter(Boolean);
  const call = (section: string) => `get_build_plan({ id: "${id}", section: "${section}"${options.length ? `, ${options.join(", ")}` : ""} })`;

  const reading =
    sections.length === 0
      ? "This plan has no further sections: everything is below."
      : `This is the overview. The plan has ${sections.length} more section${sections.length === 1 ? "" : "s"}, one per dependency, each with its edge cases in full. Read each one before you build that part, for example \`${call(sections[0]!)}\`. Sections marked \`required\` are not optional reading.`;

  return [
    `# ${parts.title}`,
    parts.lead,
    `## How to use this plan\n\n${reading}\n\n${parts.howToUse}`,
    `## Sections\n\n${parts.manifest}`,
    "---",
    parts.root,
    ...(parts.leftOut ? ["---", parts.leftOut] : []),
    "---",
    `## When you are done\n\nTwo things keep this knowledge useful, for this project and for the next one.\n\n**1. Leave a note in the project.** Add this to the project's \`AGENTS.md\`, \`CLAUDE.md\` or equivalent, filling in the blanks. Ask the user which sharing setting they want.\n\n\`\`\`markdown\n${renderProjectNote(composed.root, baseUrl)}\n\`\`\`\n\n**2. Report the outcome.** With the user's permission, call \`report_outcome\` once, with \`doc: "${id}"\` and each edge case you considered as \`handled\`, \`already_handled\`, \`skipped\`, \`not_applicable\` or \`disagree\`, plus anything that was missing or unclear.\n\nLater, when a bug fix or a new feature turns up a case that is not written here, call \`propose_addition\`.`,
  ].join("\n\n") + "\n";
}
