---
title: An agent's guess is saved as fact and repeated by every agent after it
summary: When agents save their conclusions as shared knowledge without evidence or review, a plausible mistake becomes a page later agents cite and build on. Agent-written content must be labelled, carry its evidence, rank below reviewed content, and be traceable when corrected.
applies_to:
  - recipes/knowledge-base
  - components/change-proposals
level: should
---

## Scenario

A coding agent, asked why a test fails, concludes that the payments service retries failed charges three times. It is plausible and wrong. It saves this to the team's shared notes as a lesson learned. A week later another agent reads the note and proposes adding it to the payments runbook, where it reads like a well-founded statement, and a busy reviewer accepts it. A month later an assistant answers a customer's question by citing the runbook.

Each step made the claim look more authoritative, and none checked it. When someone finally notices, nobody can tell where it started or what else repeats it.

The same happens when an answer the knowledge base generated is saved back as a page, and later answers cite that page as a source.

## Expected behavior

- Everything an agent writes is labelled as agent-written, with the person it acted for and the evidence it relied on: links to code, logs, pages or the conversation. A claim with no evidence is marked as having none.
- Agent-written notes and proposals start as unreviewed, rank below reviewed content in search and retrieval, and are left out when a caller asks for reviewed content only.
- A proposal whose only evidence is other unreviewed or generated content is flagged to the reviewer, so they know nothing in the chain was checked by a person.
- Generated answers are not saved as pages without review, and when they are, they link to the revisions they were drawn from.
- When a page is corrected, the notes, proposals and pages that cited the wrong revision can be found from the links, and their owners are told.

## Why it matters

A knowledge base that agents both read and write can turn one mistake into apparent consensus, because each copy looks like independent confirmation. Once people find a few confident wrong answers, they stop trusting the knowledge base, which costs more than any single wrong page.

## How to verify

- Save a note as an agent. It shows as agent-written and unreviewed, with the person it acted for and its evidence.
- Search with a filter for reviewed content. Unreviewed agent notes are absent. Without the filter, they rank below a reviewed page that matches equally well.
- Propose a change whose only evidence is an unreviewed note. The reviewer sees a warning saying so.
- Correct a page. The notes and pages that cited the old revision are listed, and their owners are notified.
