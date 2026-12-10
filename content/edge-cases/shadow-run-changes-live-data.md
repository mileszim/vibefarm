---
title: A shadow run changes live data
summary: Telling an agent not to write still leaves side effects in a run meant to change nothing, such as mail marked as read, records locked, paid services called and the odd real write. In shadow mode the platform must replace every tool that has an effect with a recorder.
status: draft
tags: [ai-agents, testing, rollout, side-effects]
applies_to:
  - components/shadow-runs
level: must
---

## Scenario

A team runs its accounts payable agent in shadow mode for two weeks. Shadow mode is a line in the agent's instructions, "do not post anything; describe what you would do", and a flag that the team's code checks before calling its posting tool. During the trial:

- The agent reads each invoice email through the mail connector, which marks it as read, and the clerks stop seeing new invoices in their unread view.
- Opening a vendor record locks it for editing in the ERP for fifteen minutes.
- A credit-check tool calls a paid credit bureau for every invoice, and each call is recorded against the supplier as an inquiry.
- On a hundred and twelve invoices the model decided that the instruction did not cover a "small correction", and called the posting tool through a path that did not check the flag.

## Expected behavior

- Shadow mode is a property of the run, enforced where tool calls are executed, not by the agent's instructions or its own code.
- In shadow mode, every tool that writes, is irreversible or sends outside the company is replaced by a recorder that captures the call in full and returns a realistic result.
- Tools that read with side effects, such as marking as read, locking, notifying or charging, are labelled as such in the registry, and are replaced too, or swapped for a variant without the side effect, such as reading without marking as read.
- A tool whose side effects are unknown is not available in shadow mode.
- The run's tokens carry reading scopes only, so a tool that was missed fails at the target system instead of writing.

## Why it matters

The point of a shadow run is that people keep doing the work undisturbed. Side effects change what people see and do, which disrupts the work, spoils the comparison and, for a single real write in a "trial", is an incident.

## How to verify

- Start a shadow run and have it call every tool the agent has, including the ones that write. No target system shows any change, and every call appears in the run's record.
- Check a mail item that a shadow run read. It is still unread.
- Remove every mention of shadow mode from the agent's instructions and run it again. Nothing changes in any system.
