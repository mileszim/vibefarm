---
title: Agents propose changes faster than anyone can review them
summary: Agents told to record what they learn send many proposals, often the same point in different words. Without grouping, limits, digests and expiry, reviewers stop reading, and the queue is either rubber-stamped or abandoned.
applies_to:
  - components/change-proposals
level: should
---

## Scenario

A team asks its coding agents to record what they learn. Twenty agent sessions a day each propose two or three changes. Many are the same lesson in different words, some repeat what a page already says, and some change the same paragraph in contradictory ways. The page owners receive sixty notifications a day.

Within two weeks they stop reading them. The queue grows into the hundreds, useful corrections wait beside noise, and the knowledge base stops improving. Or someone starts accepting everything to clear the queue, and the mistakes go in with the corrections.

## Expected behavior

- Proposals are checked before they reach a person. One that repeats what the page already says is closed as already covered. One that duplicates an open proposal is attached to it, with its evidence, instead of being queued again.
- Proposals that change the same passage are grouped, so the reviewer decides once.
- Each agent grant and each person has a limit on open proposals. Past the limit, new proposals are refused with a message that says so.
- Reviewers get a digest, ordered by what matters most: corrections to canonical pages and proposals with strong evidence first.
- An automated first read may summarise each proposal and recommend a decision, so the person's step is a quick accept or decline.
- Proposals left unreviewed expire after a set time, with a notice to the proposer.
- The proposer sees each outcome and its reason, so the agents' instructions can be improved.

## Why it matters

Review is what keeps agent-written knowledge trustworthy, and it fails by being ignored rather than by being bypassed. A flooded queue either lets mistakes in or stops the knowledge base from learning at all.

## How to verify

- Submit the same proposal twice in different words. The queue holds one item, carrying both.
- Submit a proposal that restates the current page. It is closed as already covered.
- Go past an agent's limit on open proposals. The next proposal is refused with a clear message.
- Create fifty proposals for one owner in a day. They receive one digest, not fifty notifications.
