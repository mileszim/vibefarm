---
title: Semantic retrieval
summary: Finding the passages that answer a question even when they use different words, by splitting documents into passages, embedding them, and combining vector search with text search, while keeping passages in step with edits, deletions and permissions.
status: draft
tags: [search, embeddings, retrieval, ai-agents]
sources:
  - title: "Anthropic: Introducing Contextual Retrieval"
    url: https://www.anthropic.com/news/contextual-retrieval
    note: Adding a short statement of each passage's place in its document before indexing, combined with text search and reranking, substantially reduced retrieval failures in their tests.
uses:
  - ref: components/full-text-search
    need: required
    note: Vector search misses exact strings such as error codes, names, ticket keys and acronyms. Run both for every query and merge the results.
  - ref: components/access-control
    need: required
    note: Each passage carries the ID of the container that governs its visibility, and every query is filtered by the reader's current access inside the search, before ranking.
  - ref: patterns/transactional-outbox
    need: recommended
    scale: medium
    note: Embedding is slow and usually calls an outside model, so it runs after the change commits. The outbox makes sure every edit, deletion and permission change reaches the passage store.
  - ref: patterns/soft-deletion
    need: recommended
    note: Deleting a document marks its passages deleted in the same step, so they stop being returned before any background clean-up runs.
---

## What it does

Text search finds documents that contain the words of a query. Semantic retrieval finds passages that mean what the query asks, in other words: "how do I get access to production?" finds the section titled "Requesting elevated database permissions". It is the retrieval half of most systems that answer questions from documents, often called retrieval-augmented generation.

It splits each document into passages, turns each passage into a vector with an embedding model, and at query time finds the passages whose vectors are closest to the query's. Like a text index, the passage store is a derived copy, so it has the same problems: it can be stale, incomplete, or visible to the wrong person. It adds two of its own. A passage loses the context of its document, and vectors made by different models cannot be compared.

## Behavior

- **Passages follow the document's structure.** Split at headings first, then paragraphs, to a target of a few hundred words, keeping lists, tables and code blocks whole or repeating their headers. Each passage records its document, the revision it was made from, its heading path and its position.
- **Each passage carries its context.** Before indexing, prefix each passage with the document's title, its heading path, and a sentence on what the document covers and applies to. A passage saying "the limit is 30 days" is useless without knowing which policy it belongs to. See [A passage means something else without its document](/edge-cases/passage-loses-its-context).
- **Hybrid by default.** Run vector search and [full-text search](/components/full-text-search) for each query and merge the two rankings, for example with reciprocal rank fusion. Optionally rerank the top merged results with a model that reads the query and each passage together.
- **Permissions are applied inside the search, before ranking.** Restrict the vector query to the containers the reader can see now. Fetching the top 20 and then dropping what the reader may not see returns too little and reveals that something was dropped. See [Search reveals content the searcher cannot open](/edge-cases/search-leaks-private-content).
- **Every vector records the model that made it**, with its version and settings, and queries are embedded with the same model. Changing model means building a new index alongside the old one and switching when it is complete. See [Changing the embedding model mixes vectors that cannot be compared](/edge-cases/embedding-model-change-mixes-vectors).
- **Edits replace passages, and deletions remove them.** A changed document's old passages are removed in the same step that adds its new ones, so a query never sees both. Deletions and permission changes reach the passage store as quickly as they reach the text index. See [Deleted content survives in search, caches and previews](/edge-cases/deleted-content-lingers-in-derived-stores).
- **Results are passages with a way back.** Each names its document, revision and heading, and links to the exact place, so a reader can open the whole document and a citation can point to what was actually read.
- **Ranking can use more than similarity.** Callers can filter by status, scope and date, and current, reviewed documents can rank above drafts and superseded ones.

## Decisions

- **Whether you need it yet.** Up to a few hundred documents, an agent reading an index and using text search does as well, with nothing extra to keep in sync. Add semantic retrieval when questions routinely use different words than the documents.
- **Where vectors live.** A vector extension in your existing database keeps passages in the same transactions and backups as everything else, and filtering by permission is an ordinary join. A separate vector store scales further, and needs the outbox and a rebuild path.
- **Which embedding model, and where it runs.** A hosted model receives every passage and every query, so check that your agreements with customers and staff allow that. A model you run yourself costs more to operate. Either way, plan to change it.
- **Passage size.** Smaller passages match more precisely and lose more context. Larger ones keep context and dilute the match. A few hundred words with a context prefix is a sound default; test it with real questions.

## Operating it

- Keep a set of real questions, each with the passages that should answer it, and run it after every change to splitting, model or ranking. Retrieval quality changes without any error.
- Measure the delay from an edit to its passages being searchable, and count documents whose passages are older than their current revision.
- Re-embedding everything is slow and costly at scale. Budget for it, and pace it so the model's rate limits still leave room for live queries.
- Log the length, filters and result counts of queries, not their text. The questions people ask an assistant are often more sensitive than the documents.
