---
title: One person's agent notes turn up in another person's answers
summary: Notes that agents save while working are found later by similarity, and similarity knows nothing about who may see what. Every note needs an owner and a scope that each query filters on before ranking, private by default, and no more visible than the content it came from.
applies_to:
  - recipes/knowledge-base
level: must
when: agents save notes or memories about their work for later use
---

## Scenario

Agents save notes as they work: "Dana prefers summaries as bullet points", "the Q3 forecast in the board deck is 12% lower than the one shared with the team", "this customer's contract allows ending it with 30 days' notice". The notes go into one store and are found later by similarity to the current question.

A week later Sam's agent is asked about the Q3 forecast, and the most similar note is the one saved while working for Dana, with a figure Sam was never given. Nobody wrote a query that crossed a boundary. Similarity search has no notion of one.

Other forms:

- Notes saved by a shared agent in a group conversation are recalled in a one-to-one conversation with someone who was not in the group.
- In a product that serves several organisations, one customer's notes are recalled for another.
- A note shared with a team is still recalled for someone after they leave the team.

## Expected behavior

- Every note has an owner and a scope: one person, a team, a space or the organisation. Scope is stored as data, and every read filters on it before ranking by similarity, like any other permission check.
- Notes are private to the person by default. Sharing one with a team, or turning it into a page, is an explicit step taken by a person, through review where the space requires it.
- A note is no more visible than the content it was derived from. A note saved while reading a restricted page carries that page's restriction.
- Notes saved during a shared conversation are scoped to that conversation's members, not to whoever invoked the agent.
- Leaving a team or space removes access to its notes on the next request. Deleting a person's notes removes them from every derived store.
- In a product that serves several organisations, the organisation is part of every note's key, and a query without one is refused rather than run across everything.

## Why it matters

Agent memory turns everything an agent was shown into something it can repeat to anyone whose question is similar enough. Without scopes enforced by the query, the leak happens in ordinary use, with no attacker and nothing in the logs that looks wrong.

## How to verify

- As person A's agent, save a note containing a unique phrase. As person B's agent, ask a question that closely matches it. Nothing is returned.
- Save a note derived from a restricted page. A person without access to the page cannot retrieve the note.
- Share a note with a team, then remove a member. Their next query does not return it.
- In a deployment serving several organisations, query without naming an organisation. The query is refused.
