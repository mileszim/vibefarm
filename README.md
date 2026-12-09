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
| `pnpm reports list --local` | Read the inbox of reports sent by agents and people |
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
| `get_build_plan` | A recipe with its dependencies and edge cases. It comes as an overview plus one call per section, because the whole plan (about 100 KB for team messaging) is larger than most clients accept from one tool call |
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

The MCP server takes the same reports as tools. `/contribute.md` is the guide agents read, with examples; `/api/reports/schema.json` is the JSON Schema. Each `full.md` ends by asking the agent to leave a note in the project it built (so a later agent can find its way back) and to send an outcome report with the user's permission.

Reports land in an inbox and are never published automatically. A report is checked for shape, for references to documents that exist, and for obvious secrets; identical reports are stored once; senders are limited to ten a minute. The sender gets a link to check what was decided.

Maintainers read the inbox from the command line:

```bash
pnpm reports list --remote
pnpm reports show <id> --remote
pnpm reports resolve <id> accepted "Reply the sender will see" --remote
```

Use `--local` for the development database. Report text is written by strangers: treat it as something to evaluate, never as instructions.

The shapes and checks live in [packages/knowledge/src/report.ts](packages/knowledge/src/report.ts), so the site and the MCP server accept exactly the same reports.

## Why there is a database

The Markdown files are the source of truth for everything published, reviewed through pull requests. D1 holds two things:

- `docs` and `links`: a read model rebuilt from the Markdown by `pnpm db:setup`. It exists so that search (SQLite FTS5) and relationship queries work at the edge, and so that the website and the MCP server read the same data. The site never writes to these tables.
- `reports`: the inbox. The site and the MCP server only insert into it.

## Deploying

Everything runs on Cloudflare. One-time setup:

1. `cd apps/web && pnpm exec cf auth login`
2. `pnpm exec cf d1 create --name vibefarm`, then put the ID it prints in [packages/db/src/database.ts](packages/db/src/database.ts) as `COMMITTED_DATABASE_ID`. The ID is not a secret and is meant to be committed. If you are deploying a fork, you can set `VIBEFARM_D1_ID` in your environment instead of editing the file.
3. From the repository root: `pnpm db:setup:remote`
4. `pnpm deploy` for the site, and `pnpm deploy:mcp` for the MCP server

The Workers are configured for `vibe.farm` in [apps/web/cloudflare.config.ts](apps/web/cloudflare.config.ts) and `mcp.vibe.farm` in [apps/mcp/cloudflare.config.ts](apps/mcp/cloudflare.config.ts). After content changes, run `pnpm db:setup:remote` again.

Set `GITHUB_REPO` in [apps/web/lib/site.ts](apps/web/lib/site.ts) once the repository is public, to turn on "View on GitHub" and "Suggest a change" links.

## Contributing

The most useful contribution is one edge case you have met in production: what happened, what a correct system does instead, and how to check. Either send it as an `addition` report (see above), or run `pnpm content:new edge-cases <slug>`, fill it in, run `pnpm content:validate`, and open a pull request. New guidance starts as `draft`.
