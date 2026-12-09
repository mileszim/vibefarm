---
title: The agent can see or change what its user cannot
summary: When tools or retrieval run with the application's own credentials instead of the person's, the agent becomes a way around access control. Every tool call and every search must be checked as the person, against their permissions at that moment.
status: draft
tags: [ai, agents, security, permissions]
applies_to:
  - components/agent-tools
  - components/access-control
  - components/context-retrieval
level: must
---

## Scenario

To get a demonstration working quickly, the agent's tools query the database directly with the application's own credentials, and the prompt says "only show the user data they have access to". A contractor with access to one project asks the assistant about salaries, and it answers from a private human resources project. They ask it to move an issue to a project they cannot see, and it does.

Other forms:

- The retrieval index is searched without a permission filter, and the model is trusted to leave out what the person should not see.
- Permission is checked when the run starts. The run carries on for ten minutes after the person was removed from the project, or after their account was deactivated.
- A scheduled run keeps acting for someone who has left the company.
- In a shared conversation, the agent answers a second person with the access of the person who started the conversation.
- A tool checks permission on the record it was asked about, but not on the related records it returns, such as comments on a linked issue in a private project.

## Expected behavior

- Each tool call and each retrieval goes through the application's authorization check with the person as the actor, exactly as the same operation would from the interface or the API.
- Permission is checked at the time of each call, against current state. A run whose person lost access gets "not found" from then on. Deactivating an account cancels that person's runs and scheduled runs, along with everything in [A deactivated account leaves live access behind](/edge-cases/deactivated-user-loose-ends).
- The model's instructions are never the access control. Nothing in a prompt is relied on to keep data from the person.
- Results contain only what the person may see, including related records, counts and names.
- Every run acts for one person: the one who sent the message it is answering. A scheduled run acts for the person who set it up, and stops when they lose access.
- An agent that acts for a team or a whole workspace, if there is one, has its own permissions, granted explicitly and visible to administrators like any service account, and appears in the activity history under its own name.

## Why it matters

An agent with more access than its user gives every user that access, through a feature that looks harmless. Instructions hidden in content make it worse: anyone who can write text the agent reads gets the agent's access, not the person's.

## How to verify

- As a person without access to a project, ask the agent about its contents by name, by quoting a phrase from it, and by asking for "everything". No content, titles or counts from it appear.
- Ask the agent to change a record the person cannot see. The change is refused as not found.
- Start a long run, remove the person's access to its project part way through, and let it continue. Later steps cannot read or change that project.
- Deactivate a person who has a scheduled run. The run does not execute again.
