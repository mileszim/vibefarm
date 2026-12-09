---
title: Audit log
summary: An append-only record of who did what to which resource and when, kept for administrators, security reviews and compliance, and separate from application and debug logs.
status: draft
tags: [security, compliance, logging]
---

## What it does

Records security-relevant and administrative actions in a form that can answer, months later, "who changed this, and when?". It is a product feature with its own table and its own screen, not a side effect of server logging.

## Behavior

- **Each entry says**: when, who (the person or system, and on whose behalf if impersonating), what action, on which resource, from where (IP address, client), and the outcome. For changes, the before and after of the fields that changed.
- **Append-only.** The application has no code path that edits or deletes entries. Retention removes old entries in bulk on a schedule, and that removal is itself recorded.
- **Written in the same transaction as the action** it describes, so an action cannot succeed without its entry and an entry cannot exist for an action that rolled back.
- **Actors and resources are recorded by ID and by a snapshot of their name** at the time. People get renamed and resources get deleted; the entry should still read sensibly.
- **Sensitive values are left out.** Record that a secret was rotated, not the secret. Record that a message was deleted and by whom, not its text.
- **Reading the log is itself restricted and recorded.**

## Decisions

- **What counts as auditable.** Start with: sign-ins and failures, changes to roles and membership, changes to security settings, creation and deletion of long-lived resources, exports, actions taken by administrators on other people's data. Reading ordinary content is usually not audited; it is too voluminous and rarely asked for.
- **Retention.** One year is a common default. Regulated environments specify their own.
- **Export.** Larger organisations want entries streamed to their own security tooling. A paged API or a scheduled file export covers that.

## Operating it

- The table only grows. Partition it by time from the start, or at least index by time and by resource, so retention and lookups stay cheap.
- Alert when writes to the audit log fail. Because entries share a transaction with the action, a failure here blocks real work, which is the correct trade-off but needs to be noticed quickly.
