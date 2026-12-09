---
title: Agent tools
summary: Exposing an application's operations to a language model as tools it can call, so that each call runs as the person the agent works for, passes the same checks as any other request, and asks before doing anything hard to undo.
status: draft
tags: [ai, agents, security, permissions]
sources:
  - title: "OWASP Top 10 for LLM Applications 2025: LLM06 Excessive Agency"
    url: https://genai.owasp.org/llmrisk/llm062025-excessive-agency/
    note: Too much functionality, too many permissions and too much autonomy, and how to limit each.
uses:
  - ref: components/access-control
    need: required
    note: Each tool calls the same authorization check as the application's own endpoints, with the person as the actor, at the moment of the call.
  - ref: patterns/idempotency-keys
    need: required
    note: The key for a change is derived from the run and the model's tool-call ID, so every way of repeating the step produces the same key.
  - ref: patterns/optimistic-concurrency
    need: required
    note: A tool that changes a record takes the version from the read the change was based on, and returns a conflict the model can act on.
  - ref: components/audit-log
    need: recommended
    scale: medium
    note: Changes made through the agent are recorded with the person as the actor and the agent as the means, with a link to the run. Record the tool and its arguments, not the conversation.
---

## What it does

Turns "the model wants to do something" into "the application does it, or explains why not". A tool is a name, a description and a schema for its arguments, offered to the model with each request. When the model asks to call one, the application runs it and gives the result back to the model as text.

The model only ever asks. Everything that matters happens in your code: who the caller is, whether they may, whether to ask the person first, and what the result says.

## Behavior

- **Tools call the application's own operations.** A tool that closes an issue calls the same function as the close button's endpoint, with its validation, permission check, activity history, events and notifications. Never give the model a database connection, a query language, a general HTTP client or a shell in production. Your code cannot check, confirm or record what those do; it sees only an opaque string.
- **The actor is the person.** Every call runs with the identity of the person the agent is working for, and records the agent as the means: "Ada closed WEB-142 through the assistant". The agent has no identity or service account with rights of its own. See [The agent can see or change what its user cannot](/edge-cases/agent-reaches-data-its-user-cannot).
- **Arguments are untrusted input.** Validate them against the schema and against the same rules as the API: lengths, allowed values, and IDs that exist and that the person can see. Models produce malformed, truncated and invented arguments, and a response cut off in the middle of a call can still parse, with fields missing.
- **Errors are results.** A failed call returns a short explanation the model can act on, such as "No issue WEB-99 that you can see" or "The description changed since you read it; read it again", and the run continues. Errors follow the same rule as the rest of the application: not found and forbidden look the same.
- **Results are sized for the model.** Return the fields that matter, page long lists, cap the size, and say when something was left out. Return names alongside IDs so the model can refer to things precisely. A tool that returns five thousand rows is paid for again on every later step of the run, and crowds out what the model needs.
- **Text written by other people is marked as such.** Descriptions, comments, emails, file contents and web pages come back delimited and labelled with where they came from. Labelling does not stop instructions in that text from working on the model. It helps, and it lets the application know that untrusted content has entered the run. See [Instructions hidden in content take over the agent](/edge-cases/instructions-in-content-take-over-agent).
- **Every tool is classified by its effect**: reads; reversible changes that only the person sees; and consequential actions, meaning anything hard to undo, visible to others, sent outside the product, that spends money, deletes, or changes who can access what. Reads run without asking. Consequential actions wait for the person's confirmation.
- **The application renders the confirmation from the exact call**, not from the model's description of it, and runs exactly what was confirmed. See [The action that runs is not the one the person approved](/edge-cases/confirmed-action-differs-from-what-runs).
- **Changes cannot happen twice.** See [Retrying or regenerating an answer repeats what the agent already did](/edge-cases/regenerated-answer-repeats-actions).
- **Changes are precise.** An edit tool sets named fields, or replaces a stated passage of text, based on the version the agent read. It does not accept a whole new copy of a record. See [The agent rewrites more than it was asked to change](/edge-cases/agent-edit-rewrites-more-than-asked).
- **The tool set fits the moment.** Offer the tools that are relevant to where the person is and to what they may do. A person who cannot delete projects is not offered a tool that deletes projects, and the permission check still runs regardless. A few tools with clear, distinct purposes are chosen correctly more often than many overlapping ones.
- **Tools that fetch URLs treat them as supplied by a stranger.** A URL the model asks for may have come from text an attacker wrote. Validate it as described in [A user-supplied URL makes your server call your own internal network](/edge-cases/server-side-request-forgery-via-user-urls).
- **Descriptions are prompts.** A tool's name, description and argument descriptions decide when the model uses it and how well. Write them for a capable newcomer: what the tool does, when to use it and when not to, what each argument means, with an example. Version them with the prompt and test them the same way.

## Decisions

- **Which operations to expose.** Start with reads and a few common, reversible changes. Add consequential actions one at a time, each with its confirmation, once you have seen how the agent uses the reads. An operation you would not put behind a single button in the interface does not belong behind a single tool.
- **What requires confirmation, and who decides.** A fixed list in code is the minimum. Administrators often want to require confirmation for more, per workspace. Confirmation can depend on the arguments: archiving one issue may run directly while archiving fifty asks first. The model's own judgement is never what skips a confirmation.
- **Bulk operations.** A tool that takes a filter, such as "every open bug labelled flaky", is efficient and dangerous. Its confirmation shows the count and the records, resolved when it is shown, and the change applies to exactly those records.
- **Calls in parallel.** Models often ask for several calls at once. Reads can run concurrently. Changes run one at a time, in the order asked for, and a failure stops the ones after it.
- **Whether other agents may use the same tools.** Customers increasingly want their own agents to work with your product. Offering the same tools over a standard protocol such as the Model Context Protocol keeps the same checks in force, with the person authenticated by an [OAuth](/components/oauth) token whose scopes limit the tools it can call. The [MCP server](/recipes/mcp-server) recipe covers that side.

## Operating it

- Log every call: tool, run, person, arguments with secrets removed, duration, outcome and result size. "Why did it do that?" cannot be answered without it.
- Watch, per tool, the error rate, how often its confirmations are declined, and how often it is called at all. A tool that is never called usually has a description that does not say when to use it.
- Keep test conversations that exercise each tool, including attempts to misuse it, and run them whenever a tool, its description or the model changes.
