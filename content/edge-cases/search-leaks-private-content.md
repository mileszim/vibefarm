---
title: Search reveals content the searcher cannot open
summary: Search results, snippets, counts and suggestions must be filtered by the searcher's permissions as they are at query time, not as they were when the content was indexed.
applies_to:
  - components/full-text-search
  - components/access-control
  - components/semantic-retrieval
level: must
---

## Scenario

Three ways this happens:

- The search query forgets the permission filter entirely, or applies it to the result list but not to the "1,204 results" count, the per-channel facet counts or the autocomplete.
- Each indexed message stores the list of people who could see it at the time. Someone removed from a private channel last week still finds its messages, because the stored list was never updated.
- Results are filtered after fetching the top 20, so a page shows 3 results and "17 hidden", which confirms that matching private content exists.

## Expected behavior

- Each indexed document carries the ID of the container that governs its visibility, such as the channel.
- Every query is restricted, inside the search engine, to the containers the searcher can see at that moment.
- The same restriction applies to counts, facets, highlights and suggestions.
- A person who has lost access to a container gets no results from it on their very next query.
- If private-channel history is hidden from members who joined later, search applies the same rule.

## Why it matters

Search is the one feature that reads across everything at once, so a missing filter exposes the whole organisation's private conversations, including human resources and legal channels, to anyone who types the right word.

## How to verify

- Index a message with a unique word in a private channel. A non-member searching for that word gets zero hits, a zero count, and no suggestion containing it.
- Remove a member from the channel, then search as them straight away. Zero hits.
- Call the search endpoint directly with a channel filter naming a channel the caller is not in. Zero hits, not an error that confirms the channel exists.
