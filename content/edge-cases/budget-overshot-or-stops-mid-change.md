---
title: A hard budget is overshot, or stops an agent halfway through a change
summary: Spending added up after each call lets parallel runs overshoot a team's cap, and a cap that stops runs wherever they are leaves changes half made. Reserve the cost of each call before making it, and as a budget runs out, stop starting runs rather than stopping runs mid-step.
status: draft
tags: [ai-agents, cost, budgets, reliability]
applies_to:
  - components/model-gateway
  - recipes/agent-platform
level: should
---

## Scenario

A division has a hard monthly cap on its agents' model spending. The gateway adds each call's cost after the response arrives, and refuses calls once the total is over the cap. In the last week of the month:

- A batch job starts two hundred runs at once. Each checks the total, finds it under the cap, and makes its calls. The division ends the month 30% over its cap.
- The next month, the cap is reached in the middle of a reconciliation run that has posted half of a set of matching journal entries. The run stops there, and the ledger is out of balance until someone notices.
- Agents whose cost centre was never recorded are billed to the platform's shared cost centre, and one team's runaway agent appears on everyone's bill.

## Expected behavior

- Before each call, the gateway reserves the most the call could cost, from the size of the input and the output limit, against the budget, and settles the actual cost afterwards. A call that cannot be reserved is refused.
- As a budget nears its cap, new runs are refused first. Runs already started finish within a small reserve, or stop at the next safe point between steps.
- Changes that must happen together are made as one step, so a run that stops leaves no half-made change, and reports what it did and what remains.
- Every agent has a cost centre in its definition, and calls without one are refused.
- Agents that must keep running, if there are any, have a separate budget agreed in advance, not an exemption granted during an incident.
- Owners are told at set points before the cap, such as 50%, 80% and 95%.

## Why it matters

Budgets are what let finance agree to agents at all, and hard caps protect one team from another. A cap that leaks under load, or breaks work when it is reached, gets turned off at the first incident, and then there is no cap.

## How to verify

- With a test budget close to its cap, start many runs at once. The total spent goes over the cap by no more than one call's reservation.
- Let a budget run out during a run that makes several related changes. The run stops between groups of changes and reports what it did.
- Make a call for an agent with no cost centre. It is refused.
