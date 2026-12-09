---
title: An action succeeds without its audit entry
summary: Audit entries must be written in the same transaction as the action they record. Written separately, a failure leaves actions with no record or records of actions that never happened.
applies_to:
  - components/audit-log
level: must
---

## Scenario

An administrator removes someone from a private channel. The handler commits the removal, then calls the audit logger, which writes to a separate store or runs in a background job. The job queue is down, or the process restarts, and the entry is never written. Six months later, during an investigation, there is no record of who removed that person or when.

The reverse: the audit entry is written first, then the action fails validation. The log now states that something happened which did not.

A third form: audit logging is wrapped in a catch-all so it "can never break the feature". It has been failing on a serialisation error for weeks and nobody knows.

## Expected behavior

- The audit entry is inserted in the same database transaction as the change. Both commit or neither does.
- A failure to write the entry fails the action. This is intentional.
- Where the audit store has to be a separate system, entries go through a transactional outbox, not a direct call.
- Bulk and background operations, such as imports, retention jobs and deprovisioning, write entries too, attributed to the system and to the person or rule that triggered them.
- Failed attempts at sensitive actions are recorded as failures, as a separate deliberate write.

## Why it matters

An audit log is only useful if its absence of an entry means the action did not happen. One known gap makes every other entry open to question, which defeats the purpose in exactly the situations it exists for.

## How to verify

- Make the audit insert fail, through a fault-injection hook, and perform an audited action. The action is rolled back.
- Make the action fail after the audit insert. No entry exists afterwards.
- Run each background job that changes audited data. Entries exist, attributed to the system and its trigger.
