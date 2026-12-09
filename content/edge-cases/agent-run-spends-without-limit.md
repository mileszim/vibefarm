---
title: An agent run loops or spends without limit
summary: A model that keeps calling tools, a script sending requests in a loop, or a prompt that grew tenfold can multiply costs overnight and starve other customers. Limit steps and tokens per run and usage per person and workspace, and alert on spending.
status: draft
tags: [ai, agents, cost, rate-limiting]
applies_to:
  - components/model-gateway
  - recipes/in-product-ai-agent
level: must
sources:
  - title: "OWASP Top 10 for LLM Applications 2025: LLM10 Unbounded Consumption"
    url: https://genai.owasp.org/llmrisk/llm102025-unbounded-consumption/
---

## Scenario

An agent searches for a record that does not exist. Each search returns nothing, and the model tries a slightly different query, four hundred times, each call resending a conversation that grows with every result. The run costs more than the customer pays in a month, and holds a worker the whole time.

Other forms:

- A customer wires the assistant into a script that asks it a question about each of fifty thousand records overnight.
- Someone signs up for a free trial and uses the assistant as a free general-purpose model.
- After a change elsewhere, a tool starts returning two megabytes, and every step of every run sends it to the model again.
- One large customer's usage exhausts the provider's rate limit, which every customer shares, and the assistant fails for everyone.
- A tool that itself calls a model, such as "summarise this document", is called by the agent in a loop.

## Expected behavior

- Each run has a maximum number of steps, a maximum number of tokens and a maximum duration. Reaching one stops the run, and tells the person what happened and what was done so far.
- Repeated identical or near-identical tool calls within a run are noticed. The model is told to stop or try something different, and the run stops if it carries on.
- Each person and each workspace has limits per hour and per day, checked before each model call, with a clear message when reached. Free and trial accounts have lower limits.
- Tool results have a maximum size. In a long run, older tool results are cleared or summarised rather than sent again in full at every step.
- Capacity is shared fairly. One workspace cannot use all of the provider's rate limit; a workspace over its share waits or is refused before others are.
- Spending is measured as it happens. An alert fires when spending per hour, overall or for one workspace, exceeds a multiple of normal.
- A switch turns the agent off for one workspace or for everyone, without a deploy.

## Why it matters

Every model call costs money, and an agent decides for itself how many calls to make. Unlike a slow database query, a runaway run does not fail on its own: it succeeds, expensively. The bill arrives after the money is spent.

## How to verify

- Give the agent a task that cannot succeed, such as finding a record that does not exist. The run stops at the step limit and says so.
- Send requests as one person faster than their limit allows. Requests beyond it are refused with a message, before any model call is made.
- Make a tool return a very large result. What reaches the model is cut to the maximum, with a note saying it was cut.
- Simulate one workspace using its maximum. Requests from another workspace still succeed.
- In a test environment, push spending above the alert threshold. The alert fires.
