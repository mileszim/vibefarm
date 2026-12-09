---
title: Full-text search
summary: Finding records by the words in them, quickly, while showing each person only results they are allowed to see and keeping the index in step with edits and deletions.
status: draft
tags: [search, indexing]
uses:
  - ref: components/access-control
    need: required
    note: Results, snippets, counts and suggestions are all filtered by the searcher's current permissions.
  - ref: patterns/soft-deletion
    need: recommended
    note: Deletions have to reach the index. A tombstone gives the indexer something to observe.
  - ref: patterns/transactional-outbox
    need: recommended
    scale: medium
    when: the index lives in a separate system from the primary database
    note: Index updates are driven from the outbox so a crash between the write and the index call cannot lose an update.
---

## What it does

Maintains a second copy of your text, organised for lookup by word, and answers queries against it. Everything difficult about search follows from that: it is a copy, so it can be stale, incomplete, or visible to the wrong person.

## Behavior

- **The index is derived data.** It can always be rebuilt from the primary database, and there is a command to do it. Nothing is stored only in the index.
- **Writes reach the index after commit, and all kinds of write reach it**: create, edit, delete, and changes to anything used for filtering, such as which container a record lives in.
- **Permissions are applied at query time.** Store on each indexed document the thing that determines visibility, such as the channel or project ID, not the list of people. At query time, restrict to the set of containers the searcher can see now. Lists of people on each document go stale the moment membership changes.
- **Everything the query returns is filtered**: the hits, the highlighted snippets, the total count, facet counts, and autocomplete suggestions.
- **Queries are bounded.** A maximum query length, a timeout, a result cap, and paging. Leading wildcards and single-character queries are rejected or limited.
- **Ranking favours recency** for conversational or activity data. Pure text relevance puts a three-year-old message above yesterday's.

## Decisions

- **Database search or a search engine.** The full-text search built into PostgreSQL, SQLite or MySQL keeps the index in the same transaction as the data, which removes most consistency problems. It is enough until you need typo tolerance, language-specific analysis across many languages, or the search load starts to hurt the primary database.
- **What is searchable.** Message text only, or also filenames, file contents, people, channel names. Each addition is another indexing path to keep correct.
- **Operators.** People quickly want "from this person", "in this channel", "before this date". Plan the filter fields on the indexed document up front, because adding one later means reindexing.

## Operating it

- Measure the delay between a write and it being searchable. People search for something they just saw and conclude search is broken when it is only behind.
- Rebuild the index on a schedule or after schema changes, into a new index, and switch over when it is complete.
- Log slow queries with their text length and filter set, not their content, since queries contain private information.
