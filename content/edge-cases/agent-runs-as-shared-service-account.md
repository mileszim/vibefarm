---
title: An agent with nobody to act for gets a shared integration account
summary: On-behalf-of tokens need a person, so agents started by events or schedules are often wired to an old integration account that can read and write everything. Each such agent needs an identity of its own, with narrow permissions approved like a person's and an owner who answers for it.
status: draft
tags: [ai-agents, identity, permissions, security]
applies_to:
  - recipes/agent-platform
  - components/agent-access
level: must
sources:
  - title: "Microsoft Entra: OAuth 2.0 on-behalf-of flow"
    url: https://learn.microsoft.com/en-us/entra/identity-platform/v2-oauth2-on-behalf-of-flow
    note: The flow works only for tokens that represent a person.
---

## Scenario

A platform passes each person's identity on to the systems their agents call, and security approved it on that basis. Then a team builds an agent that processes supplier invoices as they arrive by email, and another that reconciles accounts every night. Neither has a person to act for, and the on-behalf-of flow needs one. The quickest fix is the integration account the ERP team already has, which can read and post anything in every company code. Both agents now run with it, and so, in effect, does anyone who can get text into a supplier's invoice.

Other forms:

- A long run started by a person outlasts the person's token, and the agent falls back to a service credential "just to finish".
- An agent started by a person hands part of its work to a second agent, which runs with its own broad identity.
- The person who set up a scheduled agent leaves the company, and the agent is moved to a shared account so it keeps running.

## Expected behavior

- Every agent's definition says whom it acts as: the person who started the run, or its own identity. The platform enforces it, and a run cannot switch part way through.
- An agent with its own identity gets a workload identity issued to that agent alone, never shared with another agent, a person or an integration. Its permissions in each system are listed in its approved version, limited to what its task needs, such as reading one mailbox and creating draft invoices in one company code, and reviewed like a person's access.
- Each such identity has an accountable owner. When the owner leaves, the agent is suspended until someone else takes it over.
- A run that loses its authority, because a token cannot be renewed or the person lost access, stops at a safe point and reports why. It never carries on with a different credential.
- When one agent hands work to another, the second acts for the same person, with a token exchanged for it, or as its own identity with permissions no wider than the task needs. The chain is recorded in the run.
- Shared integration accounts are not available to agents, and the platform refuses to configure one.

## Why it matters

A shared account turns every agent that uses it into a way into everything the account can do. Instructions planted in an invoice or an email then reach the whole ERP, and the records say only that "integration" made the change.

## How to verify

- List the identity each agent in production uses. Each acts for a person or belongs to exactly one agent, and none is shared with other agents or systems.
- For an agent with its own identity, attempt a write outside its listed permissions, such as posting in another company code. The target system refuses it.
- Deactivate the owner of an agent that has its own identity. The agent is suspended, and new runs do not start.
- Let a person's token expire in the middle of a long run. The run stops and says why, and does not continue under another credential.
