---
title: An approved agent changes without being reviewed again
summary: Instructions edited in place, a connector added, a model swapped or permissions widened leave an agent in production that nobody approved. Tie each approval to an immutable agent version, refuse to run versions that were not approved, and decide which kinds of change need which review.
status: draft
tags: [ai-agents, governance, releases]
applies_to:
  - recipes/agent-platform
level: should
---

## Scenario

The review board approved version 3 of an HR assistant after a shadow trial: one model, a set of instructions, and reading access to the policy library and to each person's own leave balance. Over the next quarter, the team edits the instructions in the platform's console several times to fix poor answers, adds the payroll connector "for reading only", and switches to a cheaper model. Each change seemed small. The agent now in production can read everyone's pay, gives different answers on half of its evaluation set, and has never been reviewed.

## Expected behavior

- An agent version is immutable: its model versions, instructions, tools and their versions, scopes and autonomy. Any change makes a new version.
- The runtime runs only approved versions, and each approval names the version it applies to.
- Changes are sorted by what they need. Rewording instructions needs the evaluation set to pass. A new model version needs the evaluation set and, for actions that write, a new shadow comparison. New tools, data classes, scopes or autonomy need a review of what is new.
- The platform has no way to edit a running version in place.
- Model versions are pinned, as described in [A model update changes the agent's behavior without a deploy](/edge-cases/model-update-changes-behavior).

## Why it matters

The approval process is only as good as the link between what was approved and what runs. Agents are changed often and casually, because editing instructions feels like editing text, not releasing software.

## How to verify

- Try to edit the instructions of an approved version. The platform makes a new, unapproved version instead.
- Try to run an unapproved version in production. It is refused.
- For an agent in production, compare its running configuration with its approved version. They are identical.
