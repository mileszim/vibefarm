---
title: Decision lineage
summary: Recording for every agent run what started it, whom it acted for, which model, instructions and tools it used, what it read and what it changed, so any change an agent made can be traced to its cause and reported to security tools without copying the data.
status: draft
tags: [ai-agents, audit, compliance, observability]
uses:
  - ref: components/audit-log
    need: required
    note: Run records hold what agents did. The audit log holds what people did to agents, such as approvals, permission changes and uses of a kill switch. Both go to the same security tools.
  - ref: components/access-control
    need: required
    note: Full run records can contain everything an agent read. Reading them is limited to the agent's owners, reviewers and investigators, and every read is recorded.
  - ref: patterns/transactional-outbox
    need: recommended
    note: Export events are written with the record they describe and sent afterwards, so the SIEM receives every run, even across outages.
---

## What it does

Answers "why did this record change?" months later, when the answer is "an agent changed it". From a changed record it leads to the run that changed it. From the run it leads to the person or identity the run acted for, what started it, the exact agent version (model, instructions and tools), each model call and tool call in order, the records and documents it read with their versions, and any person who confirmed the change.

It has two audiences. Auditors, regulators and incident responders need the whole chain for one run. Security operations need the metadata of every run, streamed into the SIEM alongside everything else, to notice an agent behaving unusually.

## Behavior

- **Every change carries its run.** A write to a system of record includes the run ID in a field, a reference or a comment that the system keeps, so the record's own history leads back to the run. The run record names the record and its version before and after. See [A change made by an agent cannot be traced to why it was made](/edge-cases/agent-change-cannot-be-traced).
- **Runs reference exact versions.** The agent version, model version, instructions and tool versions are recorded by ID, and the configuration they name is kept for as long as the runs that name it.
- **What was read is recorded by reference**: the system, the record ID, and its version or the time it was read, for everything a tool returned. The inputs can then be reconstructed even where their content is not kept.
- **Records are append-only and written as the run goes**, not at the end, so a run that crashes still leaves a record of every step up to the crash.
- **The export carries identifiers, not content.** The SIEM receives who, what, when, which systems and records, outcomes, sizes, data classes and timings. Full prompts, responses and tool results stay in a restricted store inside the company's systems, if they are kept at all. See [Agent logs copy the data the platform was protecting](/edge-cases/agent-logs-copy-sensitive-data).
- **Hashes are keyed.** A plain hash of a short or predictable value, such as an account number, is reversed by hashing every possible value. Where the export needs to match content, it uses a keyed hash, with the key held outside the system receiving it.
- **Delegation is recorded whole.** When an agent hands work to another agent, or a token is exchanged several times, the run records the whole chain, starting with the person.

## Decisions

- **Keep full content or not.** Full prompts and results make investigations easier, and they are a second copy of everything the agent read. Many companies keep them briefly in a restricted store, and keep references and metadata for longer.
- **How long to keep records.** Match the systems the data came from, and what regulators require for decisions of that kind. A claims decision may need its reasons kept for years. A drafted email does not.
- **Which events go to the SIEM.** Every run's start and end, every write, every refused call, every limit reached, and every change to an agent. Not the text of every model call.

## Operating it

- Test the chain regularly. Pick a record an agent changed last month, and follow it to the run, the agent version and the inputs. Time how long it takes.
- Alert on writes with no run, runs with no records, and agents whose export has stopped.
- Give investigators a view of one run from start to finish, and a query for everything one agent or identity did between two times.
