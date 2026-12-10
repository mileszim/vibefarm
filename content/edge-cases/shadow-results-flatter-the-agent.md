---
title: Shadow results make the agent look better than it is
summary: One agreement rate, measured over two quiet weeks while people could see the agent's suggestions, hides the rare and expensive errors that matter. Hide proposals from people during the trial, report each kind of action separately, review disagreements, and cover the business's busy periods.
status: draft
tags: [ai-agents, evaluation, rollout]
applies_to:
  - components/shadow-runs
level: should
---

## Scenario

A claims agent ran in shadow for two weeks and agreed with the adjusters 94% of the time. The architecture review board approved it to act alone. In its first month it paid several large claims that adjusters would have referred for fraud investigation. Looking back:

- Most claims were simple approvals, where agreeing was easy. On referrals for investigation, the agent agreed less than half the time, over only twenty-two cases.
- Adjusters could see the agent's suggestion in their queue during the trial, and often took it.
- Claims the agent could not process, because a document failed to parse, were left out of the comparison.
- The trial ran in a quiet month, with none of the storm-season claims that make up much of the year's cost.

## Expected behavior

- People doing the work do not see the agent's proposals during a shadow run.
- Results are reported for each kind of action, with the number of cases, agreement, and harmful errors (the ones that would have cost money, harmed a customer or broken a rule) shown apart from harmless disagreements.
- Items the agent failed on, skipped or escalated are counted and reported, not dropped.
- Disagreements are reviewed by someone who decides which side was right, and a sample of agreements is reviewed too, since agreeing with a wrong decision is still wrong.
- The trial runs until each important kind of action has a minimum number of cases, and covers periods that differ, such as a month-end or a seasonal peak.
- The bar for each kind of action is agreed before the trial starts.

## Why it matters

The shadow report is what an approval rests on. A flattering average approves an agent for exactly the work it is worst at, which is usually the rare and expensive work.

## How to verify

- Read a shadow report. It shows each kind of action separately, with the number of cases and a separate rate of harmful errors.
- Look at the people's queue during a shadow run. The agent's proposals are not visible.
- Count the items received during the trial and the items in the report. They match, with failures and skips shown.
