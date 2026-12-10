---
title: Two pages disagree and agents pick one, or blend them
summary: Retrieval ranks by similarity, not authority, so when pages disagree an agent uses whichever matched best or merges them into something nobody agreed to. Pages need a status and a scope that travel with every result, and contradictions need to be found and sent to the people who can settle them.
applies_to:
  - recipes/knowledge-base
level: should
---

## Scenario

The platform team's page says new services use the relational database. An architecture page from two years ago says new services use the document store. The data team's page says "we use the document store", meaning their own pipelines. An agent setting up a new service retrieves passages from all three, and either follows whichever ranked highest or produces a hybrid that no team agreed to.

Related forms:

- One team's convention is read as company policy, because nothing on the page says whom it applies to.
- A draft and the agreed version of the same policy are both in the knowledge base, and the draft has the more recent edits.

## Expected behavior

- Pages state their scope: whom and what they apply to, such as a team, a service, a region or a period. Every result carries its scope, and callers can filter by it.
- Pages have a status such as canonical, draft, historical or deprecated. For a given subject and scope there is at most one canonical page, and canonical pages rank above drafts.
- Results that come from pages of different status or scope say so, so an agent can report "the platform team's canonical page says one thing; an older architecture page says another" instead of choosing silently.
- A scheduled check, which may use a model, looks for pages that make conflicting statements about the same subject and sends each pair to both owners as one item to resolve. It does not edit either page.

## Why it matters

Without status and scope, the page that wins is whichever one happened to use the words of the question, and agents state the result with full confidence. People settle these conflicts by asking someone; agents rarely do.

## How to verify

- Create a canonical page and a draft on the same subject. Agent search ranks the canonical page first, and the draft is labelled as a draft.
- Create two pages that make conflicting statements for different scopes. Each result carries its scope, and filtering by scope returns only the matching page.
- Run the contradiction check over two conflicting pages. One item goes to both owners, and neither page changes.
