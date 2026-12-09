---
title: A long conversation outgrows what the model can read
summary: Every model has a limit on how much text it can read at once, and answers get worse well before it. A long conversation or run must be shortened deliberately, keeping instructions and the person's requirements, instead of failing or cutting from the start.
status: draft
tags: [ai, agents, context]
applies_to:
  - recipes/in-product-ai-agent
  - components/model-gateway
level: should
---

## Scenario

A person works with the assistant all afternoon in one conversation. Early on they said "never change anything in the Billing project". Hours later the conversation, with all its tool results, is longer than the model accepts. To keep things working, the application drops the oldest messages. The rule about Billing goes with them, and the agent proposes a change in Billing.

Other forms:

- The provider refuses the request as too long, and the conversation cannot be continued at all.
- A single run reads twenty large records and fails part way, after making some of its changes.
- The application cuts the system instructions, because they come first.
- The conversation fits, but is so long that the model overlooks details, and each turn costs as much as the whole conversation so far.

## Expected behavior

- The size of each request is estimated before it is sent, and the application acts before the limit, not when the provider refuses.
- The instructions and tool definitions are never cut.
- Older tool results are cleared first, each replaced by a short note of what the tool returned. They are usually the largest part of a conversation and the least needed later.
- When that is not enough, earlier turns are replaced by a summary that keeps the decisions, requirements and constraints the person stated, and the IDs of the records the conversation is about.
- The person is told when earlier parts of the conversation were summarised, and can start a new conversation that carries the summary over.
- Large tool results are capped as they are produced, so that one result cannot fill the context.
- The full conversation stays in the database. Only what is sent to the model is shortened.

## Why it matters

Silently losing an instruction is worse than failing. The agent carries on confidently without a constraint the person believes is in force. Long contexts also cost more on every turn, and make answers worse well before they reach the limit.

## How to verify

- In a test conversation, state a constraint early, then fill the conversation past the point where shortening starts. Ask for something that would break the constraint. The agent still keeps to it.
- Push a conversation past the model's limit. It keeps working, and the person is told that earlier turns were summarised.
- Compare the first and the last request of a long conversation. The instructions and tool definitions are identical.
