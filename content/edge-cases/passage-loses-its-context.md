---
title: A passage means something else without its document
summary: Split from its document, a passage loses the title and headings that said what it is about, so it matches questions it does not answer. Index each passage with its document's title, heading path and scope, and return results with a way back to the whole document.
applies_to:
  - components/semantic-retrieval
level: should
sources:
  - title: "Anthropic: Introducing Contextual Retrieval"
    url: https://www.anthropic.com/news/contextual-retrieval
    note: In their tests, adding context to each passage cut retrieval failures by about a third, and by about half when combined with text search.
---

## Scenario

The travel policy has a section that says "Refunds must be requested within 30 days." The customer refund policy says "Refunds are issued within 14 days." Both documents are split into passages of a few paragraphs. A support agent asks how long customers have to request a refund, and retrieves the travel policy's passage: it contains "refund" and "30 days" and nothing about travel, because the title and headings ended up in other passages. The answer is confidently wrong.

The same happens with passages that rely on "this", "the service" or "as above", with tables split away from their header rows, and with numbered steps separated from the procedure they belong to.

## Expected behavior

- Passages are split along the document's structure, at headings first and then paragraphs. Tables, lists and code blocks are kept whole, or split with their headers repeated.
- Each passage is indexed with its context: the document's title, the heading path, and a short statement of what the document covers and applies to. The context is part of what is embedded and of what text search matches. It may be written by a model once per passage, and is written again when the document changes.
- Each result carries its document, heading path, scope and status, and a link to the exact place, so the reader can see where it came from and open the rest.
- Callers can ask for the neighbouring passages or the whole section.

## Why it matters

Retrieval is only as good as its passages. A passage without context can match the words of a question while coming from the wrong document, and nothing in the passage reveals it, to the agent or to the person reading the answer.

## How to verify

- Index two documents that use the same words for different things. Query for one of them. The other's passage does not rank first, and every result carries its document title and heading path.
- Index a document with a table longer than one passage. Every passage holding rows of the table includes its header row.
- Keep a set of real questions with the passages that should answer them, and check the results again after any change to passage size or splitting.
