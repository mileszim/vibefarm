---
title: An agent shows a person content they cannot see
summary: An agent that reads with broader access than the person it answers lets anyone who can talk to it read everything it can. Every agent request must be authorized as the person it serves, and an agent answering several people may use only what all of them may see.
applies_to:
  - components/agent-access
level: must
---

## Scenario

A company connects an assistant to its knowledge base through an integration account that can read every space, because that was the quickest way to set it up. An engineer asks it why another team was reorganised, and the assistant quotes the HR space's planning page. Every part worked as designed: the assistant could read the page, and the engineer was allowed to ask the assistant.

The same thing happens when:

- An agent in a team chat channel answers from one member's private documents, in front of everyone in the channel.
- A person is removed from a space, but their agent still holds a token, or a cache of passages, from before, and answers from it.
- A support assistant answers a customer using an internal page about a different customer.

## Expected behavior

- Every agent request is authorized as the person it acts for, and then checked against that person's grant to the agent. The grant can narrow the person's access, never widen it.
- No credential an agent uses can read more than the person or the audience it serves. Accounts with access to everything are not used for agents that answer people.
- An agent answering several people at once, in a shared conversation or for customers, uses only content that every person who will see the answer may see, or answers each person privately as that person.
- Access is checked at read time against current state. A person's removal from a space affects their agent's very next request. Cached passages carry the container they came from and are checked again before use.
- Search results, counts, passages and "related" items returned to an agent are filtered exactly as they would be for the person.

## Why it matters

An over-privileged agent turns everyone who can talk to it into someone who can read everything it can. This is the confused-deputy problem, and it is the easiest way for HR, legal and security content to leak, because nobody has to break anything to make it happen.

## How to verify

- Create a page in a restricted space containing a unique phrase. Connect an agent as a person outside that space and look for the phrase through search, and by fetching the page by its ID. Nothing from the page is returned, and the not-found response is the same as for a page that does not exist.
- Remove a person from a space and call the agent tools as them straight away. Nothing from the space is returned.
- Add a shared agent to a conversation whose members have different access, and ask about content only one member can see. The answer in the shared conversation does not reveal it.
- List every credential that agents use, and check that none can read more than the person or audience it serves.
