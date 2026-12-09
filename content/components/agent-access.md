---
title: Agent access
summary: Letting AI agents read and change an application's data on behalf of a person, through MCP tools or plain HTTP, with an identity of their own, permissions no wider than the person's, and limits sized for machines.
status: draft
tags: [ai-agents, mcp, apis, security]
sources:
  - title: "RFC 8693: OAuth 2.0 Token Exchange"
    url: https://www.rfc-editor.org/rfc/rfc8693
    note: A standard way to issue a token that names both the person and the party acting for them.
uses:
  - ref: components/oauth
    need: required
    note: An agent's access is an OAuth grant from the person it works for. The client is the agent, so every token names both the agent and the person. Scopes separate reading, proposing and writing.
  - ref: components/access-control
    need: required
    note: Every agent request is checked as the person it acts for, and then against what the person's grant to the agent allows. A grant can narrow the person's access, never widen it.
  - ref: components/audit-log
    need: recommended
    scale: medium
    note: Record every write, bulk read, grant and revocation with the agent and the person together.
  - ref: patterns/idempotency-keys
    need: required
    note: Agents retry after timeouts and after their own crashes, usually without knowing whether the first attempt worked. Every tool that creates or changes something accepts a key.
  - ref: patterns/cursor-pagination
    need: required
    note: Agents page through results and ask for everything changed since they last looked. Both need cursors to stay correct while data changes.
  - ref: patterns/optimistic-concurrency
    need: recommended
    note: An agent may read a record and write it minutes later, after a person changed it. Writes carry the version the agent read.
---

## What it does

Gives AI agents, such as coding assistants, chat assistants and automated workers, a way to use an application the way a person would, through an interface built for them: tools over the Model Context Protocol (MCP), or plain HTTP endpoints that return Markdown and JSON.

It has three parts:

- **Identity**: which agent this is, and which person it is acting for.
- **Interface**: what the agent can read and do, described so that a model chooses correctly.
- **Limits**: how much, how fast, and what needs the person to confirm.

An agent is neither a person nor a script. Like a script, it is fast, retries, and never gets tired. Like a person, it decides for itself what to do next, and it can be talked into things by text it reads, including text in your application's data.

The grant itself, meaning the sign-in, consent, tokens and revocation, is [OAuth](/components/oauth). How to design and run the MCP server is in [MCP server](/recipes/mcp-server). This component covers what changes once the caller is an agent working for someone.

## Behavior

- **Agents act for a person, with that person's access or less.** A grant names the person, the agent, the scopes (for example read, propose, write), and an expiry. Each request is authorized as the person and then checked against the grant. No agent has an account of its own that sees more than the people it serves. See [An agent shows a person content they cannot see](/edge-cases/agent-reads-beyond-its-person).
- **No long-lived personal tokens in configuration files.** Agents get access through the OAuth flow, where the person approves it, so it can be listed, narrowed and revoked, and it ends when the person is deactivated.
- **Agents that serve many people need a defined audience.** A support assistant or a bot in a shared channel either acts as each person who asks, one at a time, or uses only content that everyone who will see its answer may see.
- **Every change records both identities**, as in "changed by the release assistant on behalf of Sam", wherever history is shown.
- **Responses are compact and self-describing.** Markdown or small JSON rather than HTML pages. Each item carries its ID, its URL, when it last changed, and links to related items. Long items come in pages, or as an outline with a way to fetch each part. See [A tool returns more than the client will accept](/edge-cases/tool-result-too-large-for-client).
- **Tools are few and shaped around tasks**: search, fetch, list what changed since a point, propose, and apply. Each description says what the tool returns, how large the result can be and when to use it. Errors say what to do next, such as "the page changed since you read it; fetch revision 14 and try again", because the model reads them.
- **Content is returned as data, with its origin.** Each item says who wrote it, whether a person reviewed it, and whether it came from outside the organisation. The application cannot stop an agent from following instructions it reads, but it can make sure the agent knows what it is reading. See [Text returned by a tool steers the assistant into actions nobody asked for](/edge-cases/tool-result-carries-injected-instructions).
- **Writes are safe to retry and say what they were based on.** Each write takes an idempotency key, and each edit names the version it read.
- **Actions with consequences are confirmed by the person, in the application.** Deleting, changing permissions, sharing outside the organisation and bulk changes return a pending action that the person confirms, rather than relying on the agent having asked.
- **Limits per grant**: requests per minute, items read per hour, writes per day. Reading everything a person can see, one item at a time, is an export, and is limited and recorded as one.

## Decisions

- **MCP, plain HTTP, or both.** MCP gives tool discovery, typed inputs and a standard authorization flow, and is supported by the major agents. Plain HTTP that returns Markdown, with an index at a known URL such as `/llms.txt`, works for any agent that can fetch a URL and is easy to cache. Serving both from the same code is cheap.
- **What agents may write.** Read-only is simplest. Proposals that a person accepts are a safe middle. Direct writes make the person accountable for what their agent did, and need a way to find and undo everything one agent did.
- **Which agents may connect.** Any client a person approves, or only clients an administrator has approved. Companies usually want the second: an approved client can send whatever it reads anywhere it likes.
- **One shared agent identity, or acting as each person.** A shared assistant is convenient and has the confused-deputy problem built in. Prefer acting as the person who asked.

## Operating it

- Show each person, and administrators, every connected agent, what it may do, when it was last used, and a way to revoke it.
- Measure agent traffic apart from people's. It is burstier, retries more, and reads far more per action.
- Log each tool call with the agent, the person, the tool and the outcome, not the content returned.
- Treat tool descriptions as part of the interface. Changing one changes how agents behave, so review changes to them and try them with real agents.
