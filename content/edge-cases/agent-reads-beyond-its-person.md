---
title: An agent sees or changes what its person cannot
summary: An agent with broader access than the person it serves lets anyone who can talk to it read and change everything it can. Every agent request, tool call and search must be checked as that person at the moment it happens, and an agent answering several people may use only what all of them may see.
applies_to:
  - components/agent-access
  - components/agent-tools
  - components/access-control
  - components/context-retrieval
level: must
---

## Scenario

A company connects an assistant to its knowledge base through an integration account that can read every space, because that was the quickest way to set it up. An engineer asks it why another team was reorganised, and the assistant quotes the HR space's planning page. Every part worked as designed: the assistant could read the page, and the engineer was allowed to ask the assistant.

The same thing happens when:

- An in-product assistant's tools query the database with the application's own credentials, and the prompt says "only show the user data they have access to". A contractor with access to one project asks about salaries and gets an answer from a private HR project, then asks the assistant to move an issue into a project they cannot see, and it does.
- The retrieval index is searched without a permission filter, and the model is trusted to leave out what the person should not see.
- An agent in a team chat channel answers from one member's private documents, in front of everyone in the channel, or answers a second person in a shared conversation with the access of the person who started it.
- Permission is checked when a run starts, and the run carries on for ten minutes after the person was removed from a project or deactivated. A scheduled run keeps acting for someone who has left the company.
- A person is removed from a space, but their agent still holds a token, or a cache of passages, from before, and answers from it.
- A tool checks permission on the record it was asked about, but not on the related records it returns, such as comments on a linked issue in a private project.
- A support assistant answers a customer using an internal page about a different customer.

## Expected behavior

- Every agent request, tool call and retrieval is authorized as the person it acts for, through the same check as the same operation from the interface or the API, and then against that person's grant to the agent. The grant can narrow the person's access, never widen it.
- The model's instructions are never the access control. Nothing in a prompt is relied on to keep data from the person.
- No credential an agent uses can read more than the person or the audience it serves. Accounts with access to everything are not used for agents that answer people.
- Access is checked at the time of each call, against current state. A person's removal from a space affects their agent's very next request, and a run whose person lost access gets "not found" from then on. Deactivating an account cancels that person's runs and scheduled runs, along with everything in [A deactivated account leaves live access behind](/edge-cases/deactivated-user-loose-ends). Cached passages carry the container they came from and are checked again before use.
- Search results, counts, passages, names and related records returned to an agent are filtered exactly as they would be for the person.
- Every run acts for one person: the one who sent the message it is answering. A scheduled run acts for the person who set it up, and stops when they lose access.
- An agent answering several people at once, in a shared conversation or for customers, uses only content that every person who will see the answer may see, or answers each person privately as that person.
- An agent that acts for a team or a whole workspace, if there is one, has its own permissions, granted explicitly and visible to administrators like any service account, and appears in the activity history under its own name.

## Why it matters

An over-privileged agent turns everyone who can talk to it into someone who can read and change everything it can. This is the confused-deputy problem, and it is the easiest way for HR, legal and security content to leak, because nobody has to break anything to make it happen. Instructions hidden in content make it worse: anyone who can write text the agent reads gets the agent's access, not the person's.

## How to verify

- Create a record in a restricted space or project containing a unique phrase. As a person outside it, ask the agent about it by name, by quoting the phrase, and by asking for "everything", and fetch it through the agent tools by its ID. Nothing from it is returned, no titles or counts either, and the not-found response is the same as for a record that does not exist.
- Ask the agent to change a record the person cannot see. The change is refused as not found.
- Start a long run, remove the person's access to its project part way through, and let it continue. Later steps cannot read or change that project.
- Deactivate a person who has a scheduled run. The run does not execute again.
- Add a shared agent to a conversation whose members have different access, and ask about content only one member can see. The answer in the shared conversation does not reveal it.
- List every credential that agents use, and check that none can read more than the person or audience it serves.
