---
title: Internal agent platform
summary: The one approved way for a company's teams to build and run AI agents, with private model access, agents that act as the person who asked, masked data, reviewed tools, trial runs before agents may write, a record of every decision, and budgets per team.
status: draft
tags: [ai-agents, security, compliance, governance, platform-engineering]
sources:
  - title: "Mark Ajzenstadt: how enterprise agents get past security review"
    url: https://x.com/mardehaym/status/2130668540495864295
    note: The starting point for this recipe. Seven parts of a standard deployment pattern that security can approve once instead of agent by agent. They are private model access with no vendor retention, on-behalf-of identity, masking at the boundary, a pre-approved tool registry, shadow runs against live work, decision lineage exported to the SIEM, and budgets per cost centre.
  - title: "OWASP Top 10 for Agentic Applications 2026"
    url: https://genai.owasp.org/top-10-for-agentic-applications-2026/
    note: The security risks specific to agents, among them goal hijacking, tool misuse, identity and privilege abuse, supply chain, memory poisoning and rogue agents.
  - title: "Microsoft Entra: OAuth 2.0 on-behalf-of flow"
    url: https://learn.microsoft.com/en-us/entra/identity-platform/v2-oauth2-on-behalf-of-flow
    note: Passing a person's identity and permissions down a chain of services. It works only for tokens that represent a person, not for an application acting on its own.
  - title: "Okta: Set up OAuth 2.0 On-Behalf-Of Token Exchange"
    url: https://developer.okta.com/docs/guides/set-up-token-exchange/main/
    note: The same idea through RFC 8693 token exchange, with the chain of acting services recorded in the token.
uses:
  - ref: components/model-gateway
    need: required
    note: Every model call from every agent goes through it, over a private connection to models in the company's own cloud account or under a provider agreement that keeps nothing. It holds the only provider credentials, pins model versions, refuses provider features that store data, and meters usage by agent and cost centre.
  - ref: components/authentication
    need: required
    note: People sign in through the company's identity provider. An agent that runs with no person behind it, started by an event or a schedule, has a workload identity of its own, registered to that agent alone, with an accountable owner.
  - ref: components/oauth
    need: required
    note: An agent acting for a person exchanges that person's token for a short-lived token for each system it calls, naming both the person and the agent. Tokens are never passed unchanged from one service to the next.
  - ref: components/agent-access
    need: required
    note: Each system an agent reaches checks the person it acts for, with that person's roles and row-level permissions, and then what the agent's grant allows. A grant can narrow the person's access, never widen it.
  - ref: components/access-control
    need: required
    note: The platform's own permissions decide who may create agents, which tools and data classes each agent may use, who approves agents and tools, and who may read run records.
  - ref: components/agent-tools
    need: required
    note: Agents read and act only through tools. Each tool declares what it does to the systems behind it, and actions with consequences return a pending action that a person confirms.
  - ref: components/tool-registry
    need: required
    note: The catalogue of reviewed connectors that agents are built from. An agent can call only tools in the registry, at the versions its approval names, and everything else is refused where tool calls are executed.
  - ref: components/sensitive-data-tokenization
    need: recommended
    note: Needed wherever regulated data, such as card numbers, national ID numbers, health records or customer account numbers, can reach a model. Scan every path into the model, not only the person's message. Tool results carry most of it.
  - ref: components/shadow-runs
    need: required
    note: Before an agent may change anything in a system of record, such as an ERP, a claims platform or a ledger, it runs on live work with its changes recorded instead of made, and its proposals are compared with what people did. Agents that only read can skip this.
  - ref: components/decision-lineage
    need: required
    note: Every change an agent makes leads back to its run, and every run to the person or identity it acted for, the exact agent version, and what it read. Metadata is streamed to the company's SIEM. Content stays inside the boundary.
  - ref: components/audit-log
    need: required
    note: Records what people do to agents. Approvals of agents and tools, changes to an agent's permissions, autonomy or budget, uses of a kill switch, and every read of run records.
  - ref: components/change-proposals
    need: recommended
    note: Between shadow runs and acting alone, an agent proposes changes that a person accepts or declines, in the system the change belongs to. The acceptance rate is the evidence for the next step.
  - ref: components/notifications
    need: recommended
    note: Owners hear about budgets nearing their cap, agents waiting for approval, failing runs and connectors that changed upstream, as a digest unless it is urgent.
  - ref: patterns/durable-execution
    need: required
    note: Runs that change systems of record proceed as recorded steps, so a crash, a deploy or a budget running out never leaves a change half made or makes it twice.
  - ref: patterns/idempotency-keys
    need: required
    note: Every write to a system of record carries a key derived from the run and the step, so a retried or resumed run cannot post twice.
  - ref: patterns/transactional-outbox
    need: recommended
    scale: medium
    note: Run records and audit events reach the SIEM through an outbox, so an outage of the export never loses an entry and never blocks an agent.
---

## What you are building

A shared platform that a company's teams build AI agents on. A platform team runs it, and security, legal and enterprise architecture review it once. A team that wants an agent, such as one that drafts claim decisions, reconciles invoices or answers HR questions, picks tools from an approved catalogue, writes the agent's instructions, and asks for a review of only what is new about it: the data it touches, what it may change, and how well it did on a trial against real work.

The platform exists because the alternative fails in a predictable way. Teams that build agents on their own buy agent software with a company card, paste customer data into public model endpoints, and connect agents to integration accounts that can read and write everything. Security then sees each agent for the first time just before launch, has to review it from scratch, and has good reason to refuse. Leadership calls it bureaucracy. It is usually the only rational response to how the agent was built.

A platform turns the review into a checklist. The private path to models, the identity model, masking of sensitive data, the tool catalogue, the trial procedure, the records and the budgets are reviewed once, as parts of the platform. Every agent inherits them and none can opt out.

The hard part is not any single control. It is making the approved path the easiest path, so that teams use it, while keeping every control one that the platform enforces rather than one that each team promises to follow. A rule in an agent's instructions, such as "never post to the ledger" or "leave out account numbers", is a wish. A rule in the gateway, the token or the tool registry holds.

## Core capabilities

Baseline, for the first agents that touch company data:

- **One path to models.** Every model call goes through the gateway, over a private connection to models in the company's own cloud account, or to a provider whose agreement keeps nothing. Agents and connectors have no other route to a model provider, and teams never hold provider keys.
- **Agents act as someone.** An agent started by a person acts as that person, with a token exchanged for each system it calls. An agent started by an event or a schedule acts as its own registered identity, with permissions listed and approved like a person's. No agent uses a shared integration account. See [An agent with nobody to act for gets a shared integration account](/edge-cases/agent-runs-as-shared-service-account).
- **An approved tool catalogue.** Agents are built from registered connectors, each with an owner, a version, the data it touches and what it can change. Reading tools come first.
- **Agent definitions as versioned configuration**: the exact model version for each purpose, the instructions, the tools and their versions, whom the agent acts as, the data classes it may see, and what it may do alone. An approval applies to one version. See [An approved agent changes without being reviewed again](/edge-cases/agent-changes-after-approval).
- **Autonomy per action**: shadow (recorded, not done), propose (a person accepts), act with confirmation, and act. An agent moves up one action at a time, on evidence.
- **Shadow runs** for any agent that will change a system of record, compared with what people did with the same work.
- **Run records**: for every run, what started it, whom it acted for, the agent version, every model call and tool call, what it read and what it changed, with each changed record leading back to its run.
- **Limits**: steps and tokens per run, spending and request rates per agent and per team, a hard monthly cap per cost centre, and a switch that stops any agent, tool or team at once.

Usually wanted soon after:

- **Masking** of sensitive values before they reach a model, with real values restored only inside the company's systems.
- **Export to security tools**: run records, tool calls and audit events streamed to the SIEM, without the content they protect.
- **Chargeback**: usage billed to the cost centre that owns each agent, with a monthly report per team.
- **Templates** for common kinds of agent, such as a document classifier, a reply drafter or a reconciliation worker, already wired to the platform, so that a new agent starts out compliant.
- **An evaluation set per agent**, run again on every new version.
- **Self-service review**: a form that collects what is new about an agent, sends it to the right reviewers, and attaches the shadow report.

Only when the organisation is bigger:

- Data residency per agent, several model providers behind the gateway with evaluated fallbacks, reserved model capacity for critical agents, agents that hand work to other agents, an internal catalogue of finished agents that other teams can adopt, and integration with the company's model-risk process for agents that make regulated decisions, such as credit or claims.

## Data model

Names are illustrative. The relationships and invariants are what matter.

- **Agent** has a name, an owning team, a cost centre, an accountable owner (a person), whom it acts as (the person who started the run, or its own workload identity), a state (draft, shadow, proposing, acting, suspended, retired) and its current approved version.
- **Agent version** is immutable: the exact model version for each purpose, the instructions, the tools with their registry versions, the scopes it requests in each system, the data classes it may see, and the autonomy of each action. Its approval records the approvers, the date and the evidence they saw.
- **Tool**, in the registry, has a namespaced name, an owner, the server or code that implements it, a version, a fingerprint of its definition, the systems and data classes it touches, and what it does to them: reads, reads with side effects, writes, irreversible, or sends outside the company.
- **Run** names the agent version, the trigger (a person, an event or a schedule), the principal it acted as, the chain of delegation when agents hand work to each other, the mode (shadow, propose, act), the cost centre and the outcome.
- **Step** belongs to a run: a model call (model version, token counts, a reference to the prompt and response), a tool call (tool version, references to its arguments and result, the systems touched), a proposed action, a person's confirmation, or an applied change (the target system, the record, and a reference to the change there).
- **Placeholder** maps a masking token to the value it replaced, with the run, the person, the data class and an expiry.
- **Budget** belongs to a cost centre or an agent for a period: the cap, the amount reserved by calls in flight, the amount spent, and the alert thresholds.
- **Comparison** joins an action a shadow run proposed to what a person did with the same piece of work, with the match result and, where they differ, a reviewer's judgement of which was right.

Invariants worth enforcing in the database:

- A run in production names an approved agent version, and an approved version is never edited. A change makes a new version.
- Every run has exactly one principal, recorded before its first tool call.
- Run and step records are only appended.
- A placeholder belongs to exactly one run and one person.

Checked in one place in code, on every tool call: the tool and version are in the agent's approved version and in the registry, the call fits within the run's limits and the budget, and the run's mode allows it. A shadow run never reaches a tool that writes.

## Decisions that shape the design

Ask about these instead of guessing.

- **Build, buy or assemble?** Cloud providers offer agent runtimes with identity, gateways and logging built in, and AI gateway products cover model access, masking and budgets. Few cover the whole list, and none know the company's own systems. Most companies assemble: a cloud provider's runtime and model access, the identity provider they already have, and their own registry, records and review process tying them together. Decide which parts must work across clouds before choosing.
- **Where the models run.** Models in the company's own cloud account, reached through a private endpoint, keep traffic off the internet. That does not by itself mean nothing is kept: providers can retain prompts for abuse monitoring, and some features store data until it is deleted. Read the retention terms for each model and feature, and record which ones are allowed. See [The model provider keeps data the platform was approved not to send](/edge-cases/model-provider-retains-agent-data). Open-weight models run in-house keep everything inside, at the cost of capacity, operations and, often, capability.
- **How identity reaches each system.** Systems that accept tokens from the company's identity provider can take an exchanged token and enforce the person's own permissions. Many older systems, such as ERPs and mainframe applications, cannot. For those, either a connector applies the person's permissions itself and is reviewed as a security component, or the system stays off the platform until it can. Do not fill the gap with a service account that every agent shares.
- **What agents may do alone, and who decides.** Set autonomy per action, not per agent: the same agent may file a note on its own and need a person for a payment. Agree the evidence needed to move an action up a level, such as an agreement rate from shadow runs or an acceptance rate from proposals, and who signs off.
- **How strict the data boundary is.** Masking everything slows agents and breaks tasks that need real values. Masking nothing rests entirely on the private path and the provider's terms. Decide per data class: some values are never sent, some are masked, and some are allowed for approved agents.
- **What each agent's review covers.** Security reviews the platform once. Each agent's review then covers what is new: its data classes, its tools, the systems it writes to, its autonomy and its shadow results. Write that list down, give the review an owner and a target time, and keep it short.
- **What to keep, where, and for how long.** Full prompts and tool results are the most sensitive data on the platform. Decide what is kept in full and where, what goes to the SIEM (identifiers, metadata and keyed hashes), and how long each is kept, in line with the systems the data came from.
- **Chargeback or showback.** Billing teams for usage makes cost real, and needs exact attribution. Showing teams their costs without billing them is enough at first. Either way, a hard cap per cost centre protects other teams from one team's runaway agent.
- **Agents that arrive inside vendors' products.** SaaS products increasingly bring their own agents. Decide whether those go through the platform's gateway, identity and records, are reviewed as vendors, or are blocked, and make sure the rule is checked rather than assumed.

## What to leave out at small scale

For the first few agents in one business unit, you can skip these without regret:

- Building your own gateway, runtime or registry interface. A cloud provider's agent runtime and gateway, and a reviewed file in a repository listing the approved connectors and their versions, go a long way.
- Chargeback. Showing each team its costs is enough until several teams share the platform.
- Masking, while no agent can reach regulated data.
- Self-service review, templates and an internal catalogue of agents.

Do not skip, at any scale: the private model path with its retention settings checked, agents acting as a person or as their own registered identity and never through a shared account, tools pinned to reviewed versions, shadow runs before any write to a system of record, run records that link every change to its run, and hard limits with a kill switch. Each one is a reason security is right to refuse an agent, and each is harder to add once agents depend on its absence.

## Operating it

- **Make the platform the easy way.** If a team can get an agent running faster with a company card than through the platform, it will. Measure the time from request to first shadow run, and from shadow run to approval, and treat a slow review queue as an outage.
- **Find what goes around it.** Watch for traffic to model providers from anywhere but the gateway, AI products in expense reports, and grants to unknown AI applications in the identity provider. Each is a team the platform has not served yet. See [A model call goes around the private path](/edge-cases/model-call-bypasses-the-private-path).
- **Earn approval again on every change.** A new model version, new instructions or a new tool is a new agent version. Run the evaluation set for every change, and the shadow comparison again for changes that affect what the agent writes.
- **Be able to answer "what did this agent do?"** For any agent and any period: every run, every record changed, whom it acted for, and what it read. Then stop it, revoke its tokens, and undo or hand over its changes. Practise this before it is needed.
- **Watch upstream.** Connectors change, providers change their retention terms and retire models, and identity providers change token lifetimes. Check the registry and the gateway's settings against them on a schedule.
- **The numbers to watch**: the share of model traffic that goes through the gateway, the time to approve a new agent, the number of agent actions at each level of autonomy, shadow agreement and proposal acceptance by kind of action, masking detections by data class, tool calls refused by the registry, runs stopped by limits, and spending per cost centre against its budget.
