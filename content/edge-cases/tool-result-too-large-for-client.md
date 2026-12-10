---
title: A tool returns more than the client will accept
summary: Clients cap, cut short or reject large tool results, often without telling the model, which then answers from part of the data as if it were all. Every tool needs a size budget, pagination, and an explicit note when a result is incomplete.
status: draft
tags: [ai, tool-design, pagination]
applies_to:
  - recipes/mcp-server
  - components/agent-access
level: should
---

## Scenario

A `get_project` tool returns every issue in a project, with full descriptions and comments: 400 KB for an average project. What happens next depends on the client:

- One client cuts the result off at its limit. The model sees the first forty issues, does not know there were more, and answers "there are no open security bugs" with confidence.
- Another rejects the result with an error the person cannot make sense of.
- A third accepts it all. The conversation runs out of room two questions later, and earlier context is dropped.

The same thing happens on a smaller scale when a search tool returns whole documents instead of excerpts, or when one record happens to have a 2 MB log pasted into it.

## Expected behavior

- Every tool has a budget for its result, set well below the limits clients enforce. Those limits differ by client and are often a few tens of thousands of tokens.
- Tools that return lists take a limit and a cursor, return a page, and say how to get the next one.
- Large items are offered as an overview plus parts the model can request one by one, or as resource links the client reads only if needed.
- Search returns IDs, titles and short excerpts. Whole items come from a separate tool.
- When a result has been cut short, the result says so at the end, along with how to get the rest. A result is never truncated silently.
- Individual fields have limits too: a long description or attached log is shortened, with a note saying how to read all of it.

## Why it matters

A model has no way to tell that text it never received is missing. A cut-off result produces answers that are wrong and sound certain, which is worse than a visible error. Results that are too big also crowd out the rest of the conversation in every client.

## How to verify

- Call every tool against the largest real data it can meet, such as the biggest project, the longest record or the broadest search, and measure the result. Each stays within its budget.
- Page through a list tool with its cursor until the end. Every item appears exactly once.
- Make a result exceed its budget. Its last line says it was cut short and how to get the rest.
- Put a very large text into one field of one record and fetch that record. The field is shortened with a note, and the result stays within budget.
