---
title: A change made by an agent cannot be traced to why it was made
summary: The changed record shows only the person the agent acted for, the run record does not name the record, or the instructions and model that produced the change have since been overwritten. Every write must carry its run ID, and every run must name versions that are kept as long as the run is.
status: draft
tags: [ai-agents, audit, compliance]
applies_to:
  - components/decision-lineage
  - recipes/agent-platform
level: should
---

## Scenario

Internal audit asks why a supplier's bank details changed in the ERP in March. The ERP's history says the accounts payable manager made the change, because the agent acted for her with an exchanged token. She does not remember it. The platform has run records for March, but they list model calls and tool names, not which records were changed. The agent's instructions have been edited twice since, in place, and the model name it was configured with now points to a newer model. Nobody can say what the agent read, which configuration made the decision, or whether the manager confirmed it.

## Expected behavior

- Every write to a system of record carries the run ID, in a field, a reference or a comment that the system keeps, and the record's history shows "by the agent, for this person" where the system can show it.
- The run record names each record it changed, with its version before and after, or a reference to the change in the target system.
- Runs name the agent version, model version, instructions and tool versions by ID. Those versions are never edited, and are kept for as long as the runs that name them.
- A person's confirmation is recorded in the run, together with what they were shown when they confirmed.
- What the agent read is recorded by reference: the system, the record ID, and its version or the time it was read.

## Why it matters

"Why did this change?" is the question auditors, regulators and incident responders all ask. With an agent involved, the honest answer is a chain from the record to the inputs and the exact configuration. If any link is missing, nobody can explain the change, and an agent nobody can explain does not stay approved for long.

## How to verify

- Pick a record an agent changed. Starting from the record alone, find the run, the agent version, what the run read, and any confirmation, without asking the team that owns the agent.
- Change an agent's instructions. The previous version still exists unchanged, and earlier runs still name it.
