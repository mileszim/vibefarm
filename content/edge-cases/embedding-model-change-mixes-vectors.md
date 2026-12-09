---
title: Changing the embedding model mixes vectors that cannot be compared
summary: Vectors from two embedding models cannot be compared, so an index holding both, or queried with the other model, returns poor results without any error. Record the model on every vector, and change models by building a complete new index and switching to it.
applies_to:
  - components/semantic-retrieval
level: must
---

## Scenario

The team switches to a newer embedding model. New and edited documents get vectors from the new model, and everything else keeps vectors from the old one. Queries are embedded with the new model. Similarity between vectors from different models means nothing, so older documents show up at random or not at all. Nothing fails: the vectors have the same number of dimensions, or the old ones were cut down to fit.

The same happens when:

- The query path switches to the new model before or after the indexing path does, so for a while every query is compared with the other model's vectors.
- The provider changes the model behind the same name.
- A setting that changes the vectors, such as the input prefix, truncation length, normalisation or dimension count, changes on its own.

## Expected behavior

- Every vector records the model, its version and the settings that produced it. Queries are embedded with exactly the same.
- A query compares vectors from one model only. An index that mixes models is never queried as one.
- Changing model means building a complete new index alongside the old one, from the source documents, while the old one keeps serving. New writes go to both. When the new index is complete and passes the retrieval checks, queries switch to it in one step, and the old one is removed afterwards.
- The system reports how many passages exist for each model, and refuses to serve a query whose model has no complete index.

## Why it matters

Search quality drops with no error, no log line and no failing test, and the drop is usually blamed on the model or on the documents. By the time someone notices, it is hard to tell which vectors came from which model, and the only fix is a full rebuild done in a hurry.

## How to verify

- Each stored vector has a model identifier, and the count per model is available.
- Change the configured model. Queries keep using the old index until the new one is complete and has been switched to.
- Run the set of known questions against both indexes before switching. The switch is refused if the new index does worse.
- Query with a model that has no complete index. The query is refused, not answered from another model's vectors.
