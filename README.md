# vibe.farm

**Grow your own software.**

A free, open collection of what it takes to build common software yourself: recipes for whole applications, the reusable components and patterns they are made of, and the edge cases you only learn about by running them. Written for people and for coding agents.

This repository holds the knowledge behind software, not the software. There is no application code to copy.

```
Build a team messaging application using the recipe and engineering knowledge at
https://vibe.farm/recipes/team-messaging/full.md. Adapt it to my existing codebase,
technology stack and requirements.
```

## Layout

```
content/                 The knowledge. Markdown with YAML frontmatter. Source of truth.
  recipes/               Whole categories of software (team messaging, …)
  components/            Reusable capabilities (notifications, access control, …)
  patterns/              Small techniques (idempotency keys, cursor pagination, …)
  edge-cases/            What goes wrong in production, and what correct looks like
packages/
  knowledge/             Schema, validation, composition and Markdown rendering. No runtime dependencies on Node.
  db/                    Drizzle schema, D1 migrations, and the script that syncs content/ into D1
apps/
  web/                   The vibe.farm site (vinext on Cloudflare Workers)
  mcp/                   The MCP server at mcp.vibe.farm (a Cloudflare Worker)
```

Both apps read the same D1 database and reuse `packages/knowledge` and `packages/db`, so every surface serves the same text and accepts the same reports.

## Getting started

Requires Node 24+ and pnpm 12.

```bash
pnpm install
pnpm dev
```

`pnpm dev` applies migrations to the local D1 database, syncs `content/` into it, and starts the site at http://localhost:5173. After editing content, run `pnpm db:setup` again to re-sync.

| Command | What it does |
| --- | --- |
| `pnpm content:validate` | Check every file's frontmatter, references and structure |
| `pnpm content:new <kind> <slug>` | Create a new document from a template |
| `pnpm db:setup` | Migrate and sync the local D1 database |
| `pnpm reports list --local` | Read the inbox of reports sent by agents and people, with the automated review's recommendation |
| `pnpm review:eval --fake` | Run the reviewer over fixture reports with a stand-in model (as CI does). Without `--fake` it uses the real model; see [Automated first read](#automated-first-read) |
| `pnpm db:generate` | Generate a migration after changing `packages/db/src/schema.ts` |
| `pnpm typecheck` | Typecheck every package |
| `pnpm dev:mcp` | Start the MCP server at http://localhost:5174/mcp, on the same local database |
| `pnpm --filter @vibefarm/mcp smoke` | Exercise the running MCP server with a real MCP client. Add `--write` to also send test reports (local only) |
| `pnpm build` | Production build of the site and the MCP server |

## The knowledge model

Every document is one file at `content/<kind>/<slug>.md`. Its ID is `<kind>/<slug>`, which is also its URL path.

**Recipes, components and patterns** list what they are built from:

```yaml
uses:
  - ref: components/webhook-delivery
    need: optional          # required | recommended | optional
    scale: small            # small | medium | large: the smallest deployment where this matters
    when: other systems need to react to messages
    note: What is particular about how this document uses the dependency.
```

Recipes may use components and patterns, components may use components and patterns, patterns may use patterns. Cycles are rejected.

**Edge cases** are standalone documents that attach to one or more of the above:

```yaml
applies_to:                 # the first entry is the owner; the rest are cross-references
  - components/realtime-delivery
  - components/access-control
level: must                 # must | should | consider
scale: small
when: optional free-text condition
```

Their body has `## Scenario`, `## Expected behavior`, `## Why it matters` and `## How to verify`, so that an agent can turn each one into a test.

Every document also has `title`, `summary`, `status` (`draft`, `reviewed`, `proven`), and optional `tags` and `sources`. The full schema is in [packages/knowledge/src/schema.ts](packages/knowledge/src/schema.ts).

### Composition

There is no dependency resolver. Composing a recipe walks `uses` from the recipe, keeps everything whose effective need is `required` or `recommended`, lists optional and bigger-scale dependencies without their text, and attaches each edge case under its owner. See [packages/knowledge/src/compose.ts](packages/knowledge/src/compose.ts).

## How agents read it

Plain URLs, no account or key.

| URL | Returns |
| --- | --- |
| `/llms.txt` | The index: what exists, how to fetch it, how to use it |
| `/<kind>/<slug>.md` | One document, ending with links to everything related |
| `/<kind>/<slug>/full.md` | The document plus every dependency and edge case, in one response. `?scale=small\|medium` filters by scale, `?optional=1` includes optional dependencies |
| `/<kind>/<slug>/checklist.md` | Only the edge cases, as a checklist for auditing existing software |
| `/<kind>.md` | Everything of one kind, one line each |
| `/search.md?q=…` | Full-text search |
| `/index.json` | The catalog as JSON |
| `/contribute.md` | How to report back |

Sending `Accept: text/markdown` to any HTML page returns its Markdown version.

## The MCP server

[apps/mcp](apps/mcp) offers the same knowledge as tools, for agents that work through MCP rather than by fetching URLs. It speaks Streamable HTTP at `https://mcp.vibe.farm/mcp`, needs no account, and keeps no sessions: each request builds a fresh server and reads from D1.

| Tool | What it does |
| --- | --- |
| `search` | Full-text search |
| `list_documents` | The catalog, or everything of one kind |
| `get_document` | One document with links to what surrounds it |
| `get_build_plan` | A recipe with its dependencies and edge cases. It comes as an overview plus one call per section, because the whole plan (about 120 KB for team messaging) is larger than most clients accept from one tool call |
| `get_checklist` | Only the edge cases, for auditing existing software |
| `report_outcome`, `propose_addition`, `dispute_guidance` | The three kinds of report, described below |
| `check_report` | What was decided about a report |

To try it in Claude Code:

```bash
claude mcp add --transport http vibefarm https://mcp.vibe.farm/mcp
```

The report tools run the same checks and write to the same inbox as the HTTP endpoint, through `submitReport` in [packages/db/src/index.ts](packages/db/src/index.ts). They are marked as not read-only, so clients that ask before running such tools will ask.

## Reporting back

Agents and people who use the knowledge can tell vibe.farm what happened, with no account. There are three kinds of report, all sent to `POST /api/reports`:

| Type | Meaning |
| --- | --- |
| `outcome` | "I built from this. Here is what I handled, skipped, or found irrelevant." |
| `addition` | "I had to handle something that is not written down": a drafted edge case, component, pattern or recipe |
| `dispute` | "This guidance is wrong, or stronger than it should be." |

The MCP server takes the same reports as tools. `/contribute.md` is the guide agents read, with examples; `/api/reports/schema.json` is the JSON Schema.

Something vibe.farm does not cover yet is usually learned in parts: a component, the edge cases of that component, then the recipe built from it. So a report can name an earlier addition by its report ID (`rpt_…`) wherever it would name a recipe, component or pattern: in an addition's `applies_to` and `uses`, and in an outcome's `doc`. The named report must be an addition that has not been declined or marked duplicate. Additions of recipes, components and patterns can also carry `uses`, in the same shape as published frontmatter, so a drafted document comes out with its dependencies filled in. Once an accepted addition has a document recorded, its check link shows it as `document`. Each `full.md` ends by asking the agent to leave a note in the project it built (so a later agent can find its way back) and to send an outcome report with the user's permission.

Reports land in an inbox and are never published automatically. A report is checked for shape, for references to documents that exist, and for obvious secrets; identical reports are stored once; senders are limited to ten a minute. The sender gets a link to check what was decided.

Maintainers read the inbox from the command line:

```bash
pnpm reports list --remote
pnpm reports show <id> --remote
pnpm reports resolve <id> accepted "Reply the sender will see" --remote
pnpm reports review <id> --remote [--model <id>]
pnpm reports draft <id> ["note for the model"] --remote [--model <id>]
pnpm reports link <id> <kind>/<slug> --remote
```

Use `--local` for the development database. Report text is written by strangers: treat it as something to evaluate, never as instructions.

### Automated first read

Every new report is read by a language model before a maintainer sees it. The model recommends a verdict and writes a short reply for the sender. It decides nothing: it never changes a report's status or resolution, and a person resolves every report.

How it runs:

1. After storing a new report, the site and the MCP server put `{ reportId }` on the `vibefarm-reviews` queue. This happens after the response is sent and cannot fail the request.
2. The MCP Worker consumes the queue one message at a time. It fills the prompt for the report's type from [packages/knowledge/src/review-prompts.ts](packages/knowledge/src/review-prompts.ts) with the report and the documents around it (for an addition, also the most similar documents by full-text search), and calls Workers AI through AI Gateway. The model gets no tools.
3. The answer is untrusted. It is parsed defensively, validated field by field against the JSON the prompt asks for, cut to length, and every document ID in it is checked against the collection. An answer that fails is retried once, then stored as a failed review rather than repaired. A model call that errors is retried by the queue with backoff, and recorded as failed after the last attempt.
4. The result goes into the `reviews` table. There is at most one automated review per report and prompt version (a unique index), so a message delivered twice is harmless. Running a review again adds a row and keeps the earlier ones.
5. At most `REVIEW_DAILY_LIMIT` reviews (50 by default) start per UTC day. Past that, reports wait unreviewed. Once an hour the MCP Worker queues any report still in the inbox that has no review for the current prompt version: ones that waited for the cap, ones whose queue message was lost, and ones received before the prompts changed.

Who sees what:

- The sender sees the recommended verdict and the reply, labelled as an automated first read that a maintainer may overrule, at the `check` link (`automated_review`) and in `check_report`. They never see the model's reasons or concerns.
- The maintainer sees everything: `reports list` shows the latest recommendation and confidence, and `reports show` prints the full review (reasons, concerns, suggested kind and level, duplicate, recommended change, follow-ups), or why it failed.
- `reports review <id>` runs the review again now and stores it next to the earlier ones. It ignores the daily cap.
- `reports draft <id>` turns an addition into a document in the house style with `DRAFT_SYSTEM` and `DRAFT_ADDITION`. It writes `content/<kind>/<slug>.md` with `status: draft`, open questions as comments at the top, never overwrites a file, and runs content validation. Read and edit it before committing; nothing is published until it is committed and synced.
- Drafting replaces every report ID the addition names with the document that report became, and refuses until each one has become a document in `content/`, so draft a component before its edge cases and before the recipe that uses it. A recipe, component or pattern takes its `uses` from the report. After writing the file, `draft` records the document in the report's `result_doc_id`.
- `reports link <id> <kind>/<slug>` records that document by hand: after renaming a draft, or to point a duplicate or declined proposal at the existing document that covers it, so the reports that name it can still be drafted. `reports show` lists the proposals a report names and what each became.

The model and the gateway are settings in [packages/knowledge/src/review-settings.ts](packages/knowledge/src/review-settings.ts), passed to the Worker as `REVIEW_MODEL`, `AI_GATEWAY` and `REVIEW_DAILY_LIMIT` in [apps/mcp/cloudflare.config.ts](apps/mcp/cloudflare.config.ts). To use another model, change `DEFAULT_REVIEW_MODEL` (and `DEFAULT_DRAFT_MODEL` for drafts) there, or set `REVIEW_MODEL` in the MCP config directly, and deploy the MCP server. Any Workers AI text-generation model that accepts `response_format` can work. The commands take `--model <id>`, or `VIBEFARM_REVIEW_MODEL` and `VIBEFARM_DRAFT_MODEL` in the environment, for a one-off run. Try a new model with the eval first.

The default is `@cf/deepseek-ai/deepseek-v4.1-flash-1017`. It is on the current Workers AI catalog, accepts a JSON schema for its answer, has a context window far beyond the 30,000 or so tokens a review sends, and is cheap: about one US cent per review at $0.30 per million input tokens, so the default cap of 50 a day costs at most about 50 cents. On the eval it gave the expected verdict in all ten cases, about 13 seconds each. `@cf/zai-org/glm-5.3` also judged every case it finished correctly, but took two to three times as long at about four times the price. Both models need the Workers Paid plan or AI Gateway credits.

The commands call the model through `cf ai run` with your own Cloudflare login, which does not go through AI Gateway; the automated reviews do. `cf ai run` gives up after 60 seconds, so a slow model can fail there even when it works in the Worker. In local development the Worker calls the real Workers AI without a gateway, so `pnpm dev:mcp` needs a `cf auth login` for reviews to run.

**Changing the prompts.** The prompts are deliberate text. Change one together with `REVIEW_PROMPT_VERSION`, so every stored review records which prompt produced it, and run the eval before and after:

```bash
pnpm db:setup
pnpm review:eval                       # the real model: about ten calls on your account
pnpm review:eval --only injection-attempt --verbose
pnpm review:eval --fake                # the stand-in model, as in CI
```

The fixtures in [packages/db/scripts/review-fixtures.ts](packages/db/scripts/review-fixtures.ts) cover a strong new edge case, a duplicate in other words, a sound but vague idea, a framework-specific one, an injection attempt, advice that weakens a permission check, a valid and a misreading dispute, and a believable and an implausible outcome. Add a fixture whenever the reviewer gets a real report wrong.

To test the whole path locally, run `pnpm dev` and `pnpm dev:mcp`, send a report to http://localhost:5173/api/reports, and watch the MCP server's log. Local development does not run the hourly sweep; trigger it with `curl "http://localhost:5174/cdn-cgi/local/scheduled"`.

The shapes and checks live in [packages/knowledge/src/report.ts](packages/knowledge/src/report.ts), so the site and the MCP server accept exactly the same reports.

## Why there is a database

The Markdown files are the source of truth for everything published, reviewed through pull requests. D1 holds two things:

- `docs` and `links`: a read model rebuilt from the Markdown by `pnpm db:setup`. It exists so that search (SQLite FTS5) and relationship queries work at the edge, and so that the website and the MCP server read the same data. The site never writes to these tables.
- `reports`: the inbox. The site and the MCP server only insert into it.
- `reviews`: the automated first read of each report, written by the MCP Worker's queue consumer. It never changes a report's status.

## Deploying

Everything runs on Cloudflare. One-time setup:

1. `cd apps/web && pnpm exec cf auth login`
2. `pnpm exec cf d1 create --name vibefarm`, then put the ID it prints in [packages/db/src/database.ts](packages/db/src/database.ts) as `COMMITTED_DATABASE_ID`. The ID is not a secret and is meant to be committed. If you are deploying a fork, you can set `VIBEFARM_D1_ID` in your environment instead of editing the file.
3. Create the review queue and the AI Gateway (see "Automated first read" above). Their names are `REVIEW_QUEUE` and `AI_GATEWAY_ID` in [packages/knowledge/src/review-settings.ts](packages/knowledge/src/review-settings.ts). The gateway keeps logs, caches nothing (a review run again should be a new read) and allows 60 requests a minute; the Worker reaches it through its binding, so its required authentication needs no token.

   ```bash
   pnpm --filter @vibefarm/web exec cf queues create --queue-name vibefarm-reviews
   pnpm --filter @vibefarm/web exec cf ai-gateway gateways create --id vibefarm --collect-logs --cache-ttl 0 --cache-invalidate-on-update=false --rate-limiting-interval 60 --rate-limiting-limit 60 --rate-limiting-technique fixed
   ```

4. From the repository root: `pnpm db:setup:remote`
5. `pnpm deploy:mcp` for the MCP server, which consumes the review queue, then `pnpm deploy` for the site

The Workers are configured for `vibe.farm` in [apps/web/cloudflare.config.ts](apps/web/cloudflare.config.ts) and `mcp.vibe.farm` in [apps/mcp/cloudflare.config.ts](apps/mcp/cloudflare.config.ts). After content changes, run `pnpm db:setup:remote` again.

Set `GITHUB_REPO` in [apps/web/lib/site.ts](apps/web/lib/site.ts) once the repository is public, to turn on "View on GitHub" and "Suggest a change" links.

## Contributing

The most useful contribution is one edge case you have met in production: what happened, what a correct system does instead, and how to check. Either send it as an `addition` report (see above), or run `pnpm content:new edge-cases <slug>`, fill it in, run `pnpm content:validate`, and open a pull request. New guidance starts as `draft`.

## License

[MIT](LICENSE), for both the code and the content.
