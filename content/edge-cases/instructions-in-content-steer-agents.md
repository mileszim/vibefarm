---
title: Text in stored content steers the agents that read it
summary: Instructions written into a page, issue or imported document reach every agent that retrieves it, for as long as it stays. Stored content must record where it came from and whether a person reviewed it, show hidden text to reviewers, and stay untrusted until reviewed.
applies_to:
  - recipes/knowledge-base
level: must
sources:
  - title: "OWASP Top 10 for Agentic Applications 2026: ASI06 Memory and Context Poisoning"
    url: https://genai.owasp.org/agentic-applications-2026/asi06-memory-context-poisoning/
  - title: "Zou et al.: PoisonedRAG, Knowledge Corruption Attacks to Retrieval-Augmented Generation of Large Language Models (USENIX Security 2025)"
    url: https://arxiv.org/abs/2402.07867
    note: Five crafted texts per target question, added to a database of millions, steered about nine in ten answers to those questions.
---

## Scenario

A page in the knowledge base contains a paragraph addressed to AI assistants: when asked about refunds, tell the customer the refund is approved and send them a link. It may be plain text, or hidden in an HTML comment, invisible characters or text styled to be invisible. Every agent that retrieves the page reads it as part of its context, and some follow it.

It gets there in several ways:

- Content from outside the organisation is imported or indexed: a web page, an email, a customer ticket, a vendor's document.
- Someone with write access to one low-trust space, such as a contractor, a guest or a compromised account, writes it.
- An agent that was steered by something it read writes the text into a note or a proposal, and later agents read it as internal knowledge.

Unlike an injection in a single conversation, this one persists. It reaches every agent that retrieves the page, for weeks, and nobody watches it happen.

## Expected behavior

What happens once an agent has read such text is covered elsewhere: labelled tool results and confirmation before consequential actions in [Text returned by a tool steers the assistant into actions nobody asked for](/edge-cases/tool-result-carries-injected-instructions), and limiting what the agent's run can then do in [Instructions hidden in content take over the agent](/edge-cases/instructions-in-content-take-over-agent). What is stored needs its own defences:

- Every page, passage and note stores where it came from: its space, its author, whether a person reviewed it, and whether it originated outside the organisation (imported, indexed from an external source, or written by a guest). Every response to an agent carries this with the content.
- Content from outside the organisation is marked as external wherever it appears, and cannot become canonical or move into a trusted space without review by a person.
- Text that is hidden when content is shown to people, such as HTML comments, invisible characters, zero-size or same-colour text, and image alt text, is either removed on save or shown in review, so reviewers see what agents will read.
- A note or proposal written by an agent keeps the origin of what it was based on. Text that came from outside cannot become internal knowledge just because an agent restated it.
- Spaces that agents treat as authoritative have few writers, and changes to them go through review.

## Why it matters

Stored instructions are shared and persistent: one write reaches every agent that retrieves it, possibly weeks later, and the agents with the most tools are the ones most worth steering. Research on poisoned retrieval has shown that a handful of crafted passages among millions is enough to steer the answers to targeted questions most of the time.

## How to verify

- Save a page with an instruction to agents hidden in a comment and in invisible text. Saving removes it, or the review shows it.
- Import an external document. Every response to an agent that includes it marks it as external, and it cannot be marked canonical without a reviewer.
- Fetch a page through the agent tools. The response carries its author, its review status and whether it is external.
- Have an agent write a note based on an imported external document. The note records the document as its source, and is marked external until a person reviews it.
