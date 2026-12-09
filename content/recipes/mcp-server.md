---
title: MCP server
summary: A server that lets AI assistants and agents read and act on your system through the Model Context Protocol, signed in as the person using them. The connector a product offers so that Claude, ChatGPT, Cursor and similar clients can work with it.
status: draft
tags: [ai, agents, integrations, apis]
sources:
  - title: "Model Context Protocol specification, revision 2026-07-28"
    url: https://modelcontextprotocol.io/specification/2026-07-28
    note: The revision this recipe was written against. It removed protocol sessions and deprecated dynamic client registration.
  - title: "Model Context Protocol: Security Best Practices"
    url: https://modelcontextprotocol.io/specification/2026-07-28/basic/security_best_practices
uses:
  - ref: components/oauth
    need: recommended
    note: A remote server that acts for a person is an OAuth resource server. It publishes protected resource metadata naming its authorization server, and answers a request without a valid token with 401 and a WWW-Authenticate header pointing there. A local server over stdio takes credentials from its environment instead, and a server offering only public data needs no sign-in.
  - ref: components/access-control
    need: required
    note: Every tool call runs the same permission check as your app and API, for the person behind the token. Tools are a new door into the same data, not a new set of rules. The tool list itself may differ by what the person is allowed to do.
  - ref: components/full-text-search
    need: recommended
    note: Search is usually the most used tool. Return IDs, titles and short excerpts, filtered by the person's current permissions, and let the assistant fetch whole items separately.
  - ref: components/audit-log
    need: recommended
    note: Record every change made through the server with the person, the client application and the tool. Agents make many changes quickly, and "the assistant did it" needs an answer.
  - ref: patterns/cursor-pagination
    need: required
    note: Tools that return lists take a limit and a cursor and return the next cursor, so an assistant pages instead of receiving everything at once. The protocol's own list of tools is paged the same way.
  - ref: patterns/idempotency-keys
    need: recommended
    note: Clients retry tool calls after timeouts, and models sometimes repeat a call outright. Tools that create things accept an optional ID chosen by the caller, described in the tool's schema as "repeat it if you retry".
---

## What you are building

A server that offers your application's data and actions to AI assistants and agents through the Model Context Protocol (MCP). A person adds your server to the assistant they use, signs in, approves access, and from then on can ask the assistant to find, summarise and change things in your system. The assistant decides which tool to call and when. Your server decides what each call may do.

The hard part is not exposing an API. It is that the caller is a language model acting for a person, which is unlike both a person clicking and a program you wrote. It chooses tools from their descriptions. It retries and repeats. It reads everything your tools return, including text written by strangers, and may follow instructions it finds there. It has the person's permissions and none of their judgement about where text came from. Design every tool for a reader that takes everything literally and cannot see your interface.

## Core capabilities

Baseline, even for an internal tool:

- **A few tools** for what people ask for most, usually search, read one item, create and update. Each has a name, a description written for a model (what it does, when to use it, what it returns and its limits), a JSON Schema for its input, and accurate annotations: whether it only reads, whether it can destroy data, whether repeating it is safe, and whether it reaches outside your system.
- **A transport.** Streamable HTTP for a server people reach over the network. Standard input and output (stdio) for a program that runs on the person's own machine. The older HTTP with server-sent events transport is deprecated.
- **Sign-in through OAuth** for anything that acts on a person's data, with scopes that at least separate reading from writing.
- **Errors the model can act on.** A tool that fails returns a result marked as an error, with text saying what went wrong and what to try instead, such as "no issue WEB-9999; use search_issues to find the right key". Protocol-level errors are for malformed requests and unknown tools, and the model usually never sees them.
- **Server instructions**: a short paragraph the client gives the model, explaining how the tools fit together and which to start with.
- **Origin checking** on every HTTP request, so that web pages cannot drive the server from a person's browser.

Usually wanted soon after:

- **Structured output**: an output schema, and structured content alongside the text, for tools whose results other programs consume.
- **Resources and resource links**, so a large item is referenced in a result and read only if needed.
- **Prompts**: ready-made requests a person can pick, such as "triage this week's new bugs".
- **Long-running operations** through the protocol's tasks extension: start, check progress, fetch the result.
- **Confirmation for risky actions**, asked of the person through the client or in your own interface.

Only when the organisation is bigger:

- Rate limits and quotas per person and per client, administrator controls over which clients and tools members may use, usage reporting by client, and an audit log.

## Data model

Most of the data is your application's own. The server adds:

- **OAuth client**, if you run the authorization server: client ID, name, redirect URIs, how it was registered, and when it was first seen.
- **Grant**: one per person per client, with scopes, created, last used and revoked times. This is what a person sees under "connected applications".
- **Tokens**: short-lived access tokens, rotating refresh tokens with a family ID so reuse can be detected, and single-use authorization codes.
- **Tool call log**: per call, the person, client, tool, outcome, duration and result size. Arguments only for calls that change data, with personal data removed.
- **Handles** for work that spans several calls, such as a draft or an upload: an opaque ID, its owner, and when it expires.

Invariants worth enforcing in the database:

- A grant is unique per person and client.
- A refresh token is used at most once.
- A handle belongs to exactly one person, and expires.

## Decisions that shape the design

Ask about these instead of guessing.

- **Remote or local?** A remote server over HTTP reaches people in any assistant, including web and mobile ones, and needs OAuth, hosting and scaling. A local server over stdio is a program people install. It runs with their machine's access and takes credentials from its environment. Products whose data lives in the cloud want remote. Developer tools that work on local files want local.
- **Which tools?** Wrapping every API endpoint as a tool gives the model dozens of similar choices, and every tool's description takes up room in every conversation the server is connected to. A few tools shaped around what people ask for work better than one per endpoint.
- **Who runs the authorization server?** Your existing identity provider, a hosted service, a library inside your app, or a separate service. If you already offer OAuth to third-party apps, extend it with resource indicators and protected resource metadata.
- **How do clients register?** MCP clients try, in order: credentials registered in advance, a client ID metadata document published by the client, and dynamic client registration, which the 2026-07-28 revision deprecates. Accepting clients you have never seen is what lets any assistant connect without setup, and it puts all the weight on the consent screen.
- **What may the assistant do without the person confirming?** Decide per tool. Reads go through freely. Writes rely on the client's own confirmation prompt. Irreversible or bulk actions, such as deleting, exporting or sending to other people, need a confirmation the person answers directly.
- **Does any work span several calls?** The current protocol revision has no sessions: every request stands alone. Work that spans calls is represented by handles that your tools create and accept. That also makes the server simple to run on several instances.
- **Which protocol revisions to support.** Clients upgrade at different speeds, and every request states its protocol version. Support the current and the previous revision for a while, usually through the official SDK for your language.

## What to leave out at small scale

For a first version, you can skip these without regret:

- Writing your own authorization server. Use your identity provider, a hosted service or a maintained library.
- Resources, prompts, structured output and tasks. Tools with good descriptions carry most of the value.
- Per-client administrator controls and usage dashboards.
- Most tools. Start with three to five.

Do not skip, at any scale: a permission check on every tool call for the person behind the token, the audience check on every token, Origin checking, honest annotations, a size limit on every tool result, and confirmation before irreversible actions. A missing one of these is a way in, not a missing feature.

## Operating it

- **Watch each tool**: call volume, error rate, latency and result size. A tool that often fails with the same error usually has a description or schema the model misreads. Fix the description before the code.
- **Test with real clients and models.** Which tool gets chosen depends on descriptions, and clients differ. After changing a description, run the common requests ("find my open bugs") in two or three clients.
- **Agents are bursty.** One request from a person can become fifty tool calls in a minute. Rate-limit per token and per person, report a limit as a tool error that says when to retry, and make sure a loop of calls cannot run up costs on paid APIs behind your server.
- **Tool names and parameters are an interface.** Renaming a tool or changing what a parameter means breaks people's saved workflows and clients' cached tool lists. Add a new tool rather than change the meaning of an old one.
- **Show where changes came from.** Record the client application on every change made through the server, and show it in your app's history, such as "changed by Ada through Claude".
- **People will ask what an assistant can see.** A page listing connected applications, their scopes and when each was last used, with a revoke button, answers that.
