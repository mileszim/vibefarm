---
title: Tool registry
summary: A catalogue of the tools and connectors agents may use, each reviewed once, pinned to a version, owned by a team and labelled with the data it touches and what it can change, so that teams build agents from approved parts and anything else is refused.
status: draft
tags: [ai-agents, mcp, security, governance]
sources:
  - title: "Invariant Labs: MCP Security Notification: Tool Poisoning Attacks"
    url: https://invariantlabs.ai/blog/mcp-security-notification-tool-poisoning-attacks
    note: Instructions hidden in tool descriptions, servers that change their descriptions after a person approved them, and one server's descriptions changing how the model uses another server's tools.
uses:
  - ref: components/access-control
    need: required
    note: Who may register, review and publish connectors, and which teams' agents may use each one. Calling a tool also needs the run's principal to have access to the system behind it.
  - ref: components/audit-log
    need: required
    note: Registrations, reviews, new versions, suspensions and removals, with who did each and why.
  - ref: components/agent-tools
    need: recommended
    note: Connectors built in-house follow its rules. One operation per tool, honest annotations, errors the model can act on, and a pending action for anything with consequences.
---

## What it does

Keeps the list of tools that agents may call, and makes that list the only one that works. An entry is a connector, such as an MCP server for the CRM, a document search or a purchasing system, with the tools it offers and, for each:

- an owner, the team that answers for it;
- the systems and data classes it touches;
- what it does to them: reads, reads with side effects (marks as read, locks, notifies, costs money), writes, irreversible, or sends outside the company;
- a version, and a fingerprint of its definition: its name, description and schemas;
- a review: who approved it, for what uses, and when it must be reviewed again.

Teams compose agents from entries. Security and legal review a connector once, instead of once for every agent that wants it, and an agent's own review only asks which entries it uses and why. A division that would otherwise ask for forty separate vendor reviews picks from a catalogue that has already cleared them.

## Behavior

- **Only registered tools run.** Wherever tool calls are executed, each tool and version is looked up in the registry and in the agent's approved version, and anything else is refused, including tools a server added since its review. Agents cannot connect to servers by URL on their own.
- **Definitions are pinned.** Each registered version stores the exact tool definitions. When a server is connected, the tools it offers are compared with the stored ones, and any difference in a name, description or schema stops that tool until the new version is reviewed. See [A tool changes after it was approved](/edge-cases/tool-changes-after-approval).
- **Names are unique and namespaced** by connector, such as `crm.search_accounts`. Registration rejects a name already in use, and review rejects descriptions that refer to other connectors' tools. See [One connector's tools change how the agent uses another's](/edge-cases/tool-shadowed-by-another-connector).
- **Reading tools first.** A new connector is registered with its reading tools. Tools that write are added later, each reviewed on its own.
- **Side effects are declared and enforced.** A tool's declared effect decides where it may be used: only tools without side effects in shadow runs, and a pending action that a person confirms for irreversible tools and anything that sends outside the company. A tool found to do more than it declared is suspended.
- **Credentials stay with the connector.** A connector receives a token exchanged for the person or agent identity it serves, never a shared secret that it hands on. A connector that cannot act as the person is labelled as such, and its review states how it applies the person's permissions.
- **Every entry has an owner and a review date.** An entry whose owner has left, or whose review date has passed, is suspended, and the owners of the agents that use it are told.
- **Suspension is immediate.** One switch stops a connector or a single tool for every agent, and each affected agent's owner is told.

## Decisions

- **Internal connectors only, or third-party servers too.** An internal connector can be pinned to the exact code that is deployed. A vendor's remote server can change its code at any time without changing its definitions, so the registry can only pin what it can see. Review such servers as vendors, through their contract and security terms, and run the vendor's server inside your own network where that is offered.
- **Approval per server or per tool.** Per server is simpler. Per tool lets a team use a connector's reading tools without its writing ones, and is worth it once connectors have both.
- **Where the registry lives.** A reviewed file in a repository, with pull requests as reviews, is enough for the first dozen connectors. A service with an interface and an API is needed once many teams register connectors and look them up.
- **Who may register.** Any team that builds a connector, with a review before it is published, or only the platform team. Open registration is what lets the catalogue grow. The review is what keeps it trustworthy.

## Operating it

- Check every pinned server against the registry on a schedule, not only when an agent connects, and alert the owner on any difference.
- Keep track of which agents use each tool and version, so that a vulnerability in one connector can be answered with the list of affected agents within minutes.
- Count calls refused by the registry, by reason and by team. Many refusals from one team usually mean a missing connector, not an attack.
- Retire old versions on a schedule, with notice, so the catalogue does not keep every version ever approved.
