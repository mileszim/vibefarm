---
title: Context retrieval
summary: Finding the records a language model needs in order to answer, from the application's own data at the moment of the question, filtered by what the person asking may see, and keeping track of where every piece came from.
status: draft
tags: [ai, search, retrieval, permissions]
sources:
  - title: "OWASP Top 10 for LLM Applications 2025: LLM08 Vector and Embedding Weaknesses"
    url: https://genai.owasp.org/llmrisk/llm082025-vector-and-embedding-weaknesses/
    note: Retrieval that ignores permissions, planted documents, and leaks between customers sharing an index.
uses:
  - ref: components/access-control
    need: required
    note: Retrieval is filtered by the asker's permissions as they are at the moment of the question, inside the query rather than after it.
  - ref: components/full-text-search
    need: recommended
    note: Keyword search finds exact names, IDs and error messages that semantic similarity misses. Many products start with keyword search alone, used through search tools the agent calls.
  - ref: patterns/soft-deletion
    need: recommended
    note: Deleted and edited records leave the retrieval index, including every chunk and embedding made from them.
---

## What it does

A language model knows nothing about your customers' data. Retrieval finds the few records that are relevant to a question and puts their text in front of the model, so that the answer rests on what is actually in the product, with a reference back to where each fact came from.

There are two ways to do it, and most agents use both:

- **The agent searches.** Search and fetch are tools. The model decides what to look for, reads the results, refines its query and follows links between records. Slower and more thorough, and it reuses the search the product already has.
- **The application searches first.** Before calling the model, the application finds likely records and includes them in the prompt. Faster for one-off questions, with no round trips through tools.

## Behavior

- **Permissions are applied inside the query.** Each indexed item stores what governs its visibility, such as its project, channel or folder, and every retrieval is restricted to the containers the asker can see now. Filtering the top results after searching returns too few and reveals that hidden matches exist. See [Search reveals content the searcher cannot open](/edge-cases/search-leaks-private-content).
- **Keyword and semantic search together.** Semantic search over embeddings finds passages that say the same thing in other words. Keyword search finds exact identifiers, names and error messages. Run both and merge the results.
- **Every piece carries its source**: record ID, field, container, and the version or time it was indexed. Answers refer to records by these, and links in answers are built from them by the application, not written by the model. See [The agent refers to records that do not exist](/edge-cases/agent-cites-records-that-do-not-exist).
- **Long records are split into chunks** that make sense on their own, such as the sections of a document, each starting with the record's title and the heading it sits under.
- **The index is derived data.** It can be rebuilt from the primary database. Creates, edits, deletions and moves between containers all reach it, and embeddings are recomputed when the text changes.
- **Changing the embedding model means embedding everything again.** Vectors from different models cannot be compared. Build a new index alongside the old one and switch when it is complete.
- **Retrieval finds, reads confirm.** The index may be seconds or minutes behind. When an answer or an action depends on a record's current state, the agent reads the record itself through a tool.
- **Retrieved text is untrusted.** Someone else wrote it, possibly to influence the agent. It goes into the prompt as data to read, never as instructions. See [Instructions hidden in content take over the agent](/edge-cases/instructions-in-content-take-over-agent).
- **Retrieval is bounded**: a fixed number of results and of tokens per retrieval, most relevant first.

## Decisions

- **Whether you need embeddings yet.** Search tools over keyword search and good filters answer a large share of questions. Add semantic search when evaluation shows questions failing because they are worded differently from the records.
- **What to index.** Which record types and fields; comments; the contents of attached files, which means parsing untrusted files; help documentation. Each source is another path to keep current, filtered by permission and deletable.
- **Where vectors live.** A vector extension in the primary database keeps permissions, edits and deletions in one transaction. A separate vector store is one more copy to keep in step.
- **Separation between customers.** One index with a workspace filter on every query, or one index per workspace. Either way, a query without a workspace filter must be impossible to write, not merely discouraged.

## Operating it

- Measure retrieval on its own. For a set of questions with known relevant records, check how often those records appear in the top results. When answers are wrong, this tells you whether retrieval or the model is at fault.
- Watch how far the index lags behind writes, and the progress of any job that embeds everything again.
- Log queries by length and filters, not by content. Queries contain private information.
