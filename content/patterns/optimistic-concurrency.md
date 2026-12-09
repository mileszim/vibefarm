---
title: Optimistic concurrency control
summary: Detecting that a record changed between the moment someone read it and the moment they saved it, by checking a version number on every write, so that one person's save never silently erases another's.
status: draft
tags: [concurrency, data-integrity, apis]
sources:
  - title: "RFC 9110: HTTP Semantics, section 13: Conditional Requests"
    url: https://www.rfc-editor.org/rfc/rfc9110#name-conditional-requests
    note: ETag, If-Match and 412 Precondition Failed, the standard HTTP form of this pattern.
---

## Problem

Two people open the same record and both change it. The second save overwrites the first, and nobody is told. The same happens with one person in two tabs, a person and an integration, or a mobile client syncing an hour after it went offline. This is called a lost update, and it is invisible: no error and nothing in the logs, just work that was done and is gone.

Locking the record while someone has it open fails differently. People leave tabs open for days, so the lock has to expire, be broken by someone, or block everyone.

## Approach

- **Every record carries a version**: an integer that goes up by one on every write. A last-modified timestamp is a weaker substitute, because two writes can share one.
- **Clients send the version they read** along with their change.
- **The write is conditional, in one statement**: update the row where its ID matches and its version equals the one sent, and increment the version. If no row was updated, someone else changed it first. Reading the version, comparing it in code and then writing has the same race the check is meant to prevent.
- **A conflict is answered, not swallowed.** The server responds with the record's current state, as 409 Conflict, or as 412 Precondition Failed when the version travels as an ETag in an If-Match header. The client shows the person what changed and lets them apply their edit again.
- **Write only the fields that changed.** A client that sends the whole record on every save turns unrelated edits into conflicts, or, with no version check, into silent reverts of fields the person never touched. When each save carries only its own fields, most simultaneous edits do not conflict at all: one person changes the status while another edits the title, and both apply.
- **Check the version where the edit depends on what was there before.** Setting a status does not depend on the title, and can be applied whatever else changed. Rewriting a description depends on the text the person started from, so it needs the check. Some systems keep a version per long-text field for this, or have the client send the field's previous value and compare that.
- **Collections change by adding and removing**, not by replacing. Adding a label sends "add this label", not the whole new list of labels.

## Trade-offs

- Conflicts reach people, so the interface needs a way to show them. For a paragraph of text, showing both versions and letting the person choose is enough. When several people routinely edit the same long document at the same moment, conflict screens become frequent and this pattern is no longer enough.
- Every writer has to send a version, including integrations, imports and bulk operations. An API that accepts writes without one should do so on purpose, field by field.
- A retried save whose first attempt succeeded arrives with an old version and looks like a conflict. Recognise it, with an [idempotency key](/patterns/idempotency-keys) or by noticing that the stored value already equals the requested one, and report success.

## Alternatives

- **Last write wins** is acceptable for fields where only the latest value matters and an overwrite is obvious and easy to reverse, such as a status, an assignee or a toggle. It is not acceptable for text.
- **Pessimistic locking**, where a record is checked out by one person, suits long and deliberate edits with a single owner at a time, such as a contract under revision. It needs lock expiry and a way to break a lock.
- **Operational transformation and CRDTs** merge simultaneous edits to the same text character by character, as collaborative editors do. Use them when people routinely type in the same document at once. They are far more complex.
