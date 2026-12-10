---
title: Shadow runs
summary: Running a new agent, or a new version of one, on real work with its changes recorded instead of made, and comparing what it would have done with what people did, to measure how often it is right before it is allowed to act.
status: draft
tags: [ai-agents, evaluation, testing, rollout]
uses:
  - ref: components/agent-tools
    need: required
    note: In a shadow run, the platform replaces every tool that writes or has side effects with a recorder, so the agent's proposed changes are captured in full and reach no system.
  - ref: components/access-control
    need: required
    note: Shadow runs read real data as the identity the agent will have in production, with reading scopes only. Their records are as sensitive as the data they read, and only the agent's owners and reviewers can see them.
---

## What it does

Gives an agent a trial on live work without letting it touch anything. For a set period, the agent receives the same work as the people who do it today: the same claims, invoices, tickets or requests, as they arrive. It runs to the end, and each change it would make is recorded instead of made. People keep doing the work as usual. Afterwards, each proposed change is compared with what a person actually did with the same item, and the disagreements are reviewed to see which side was right.

The result is evidence that an architecture review board, a risk committee or the owner of the process can decide on: how often the agent agreed with people, on which kinds of work, how often it was wrong in ways that matter, and what it cost. It replaces a demonstration on chosen examples.

## Behavior

- **Writes are impossible, not discouraged.** The platform replaces every tool that writes, sends or has side effects with a recorder that captures the call and returns a realistic result. The agent's instructions are not changed to say "do not write", and the agent is not trusted to comply. See [A shadow run changes live data](/edge-cases/shadow-run-changes-live-data).
- **The same work, under the same identity.** The agent sees work as it arrives, as the identity it will have in production, with reading scopes only. It does not get an account that sees more.
- **People do not see the agent's proposals** during the trial. Showing them changes what people do, and the comparison then measures how persuasive the agent is, not how often it is right.
- **Each proposed action is linked to its piece of work** and to what a person did with it, once they have, using a rule for what counts as a match that is set per kind of action: the same decision, the same field and value, an amount within a tolerance.
- **Disagreements are reviewed.** Every disagreement on an expensive action, and a sample of the rest, goes to someone who decides which side was right or that both were acceptable. A sample of agreements is reviewed too, since agreeing with a wrong decision is still wrong.
- **Results are reported per kind of action**, such as approve, refer, reject or change an amount, with the number of cases, agreement, harmful errors, and the items the agent failed on or declined, never as one overall figure. See [Shadow results make the agent look better than it is](/edge-cases/shadow-results-flatter-the-agent).
- **Results belong to one agent version.** A new model, new instructions or new tools make the comparison out of date for the actions they could affect.

## Decisions

- **How long.** Long enough to see enough of the rare and expensive cases, and to cover the business's cycles, such as a month-end close, a quarter-end or a seasonal peak. Two weeks is often not enough for a finance process.
- **Every item or a sample.** Running on every item gives the most evidence and costs the most. A sample that deliberately includes rare kinds of work is usually enough.
- **What counts as agreement.** Exact match for decisions, a tolerance for amounts, and a person's judgement for free text such as drafted replies. Decide before the trial, not after seeing the results.
- **The bar for moving up.** Agree the agreement and harmful-error rates each action needs before the trial, with the owner of the process. One action can move up while the others stay in shadow.
- **Shadow, then propose.** Many teams go from shadow runs to proposals that a person accepts before letting an agent act alone. Acceptance of proposals is a second line of evidence, gathered with people watching.

## Operating it

- Keep shadow runs available for agents already in production, and run each new version in shadow beside the current one before switching.
- Budget for it. A shadow run costs as much as a real one and produces nothing that is used.
- Delete shadow records on the same schedule as the data they were drawn from. They hold copies of real work.
- Report what the agent did not do: items it skipped, escalated or failed on. High agreement on the items it handled can hide that it handled few.
