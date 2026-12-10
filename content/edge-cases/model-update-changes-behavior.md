---
title: A model update changes the agent's behavior without a deploy
summary: Using a model alias the provider moves to new versions, or switching models without testing, changes how the agent answers and uses tools overnight. Pin exact model versions, and change them only after running the evaluation set.
status: draft
tags: [ai, llm, evaluation, releases]
applies_to:
  - components/model-gateway
level: should
---

## Scenario

The gateway is configured with the provider's "latest" alias for its model. The provider points the alias at a new version. Overnight, the agent starts sending the search tool an argument format that fails validation half the time, writes answers twice as long, and stops mentioning when it needs confirmation. No code changed, so nobody connects the support tickets to a cause.

Other forms:

- A model is retired on a published date nobody was tracking, and requests start failing.
- An engineer switches to a cheaper model to cut costs, checks a few conversations by hand, and ships. Multi-step tasks quietly start failing more often.
- A prompt change that fixes one case breaks three others.

## Expected behavior

- The gateway names an exact model version for each purpose, never a moving alias.
- A change of model, prompt, tool descriptions or parameters is a reviewed change, like code, and each run records the versions it used.
- Before a change ships, the evaluation set runs on both the current and the new configuration, and the results are compared: tasks completed, tool errors, confirmations proposed, length, cost and time.
- Larger changes roll out gradually, to a share of runs or workspaces, with the same numbers compared between old and new.
- The retirement dates of the models in use are tracked, and moves are planned before them.

## Why it matters

A model is a dependency that changes behavior, not just speed, and the change shows up in the parts of a product hardest to test by hand: judgement, tool use and tone. Without a pinned version and an evaluation, there is no telling whether a problem started with your change or the provider's.

## How to verify

- Read the gateway's configuration. Every model is named by an exact version.
- Propose a change of model. The evaluation runs, and its comparison is part of the review.
- Pick a run from a week ago. The model and prompt versions it used are recorded.
