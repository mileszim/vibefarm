---
title: Soft deletion
summary: Marking a record as deleted instead of removing its row, so that references stay valid, other systems can learn about the deletion, and mistakes can be undone.
status: draft
tags: [data-modeling, deletion, privacy]
---

## Problem

Removing a row outright breaks things that point at it: replies to a deleted message, history entries that mention a deleted user, clients that already hold a copy and will never hear it is gone. It also cannot be undone, and leaves nothing for a search indexer or a cache to notice.

## Approach

Add a nullable "deleted at" timestamp. Deleting sets it. Everything that reads the table treats rows with it set as absent, or shows a placeholder.

- **Decide per table, not globally.** Soft deletion is useful where other records refer to the row, where people expect undo, or where other systems need to observe the deletion. Join tables and derived data are usually better deleted outright.
- **Hide deleted rows in one place.** A database view, a default scope in the data layer, or row-level security. Relying on every query to remember the filter guarantees that one will forget.
- **Remove the content, keep the shell.** For privacy, deleting should blank the sensitive fields immediately, such as the message body, and keep only what references need: the ID, the position, the fact that something was here.
- **Deletion is an event.** Publish it like any other change so realtime clients, search indexes, caches and notification queues act on it.
- **Soft deletion is not the end.** A scheduled job removes soft-deleted rows for good after a retention period. Without it, "deleted" data lives forever, which conflicts with most privacy commitments.

## Trade-offs

- Every unique constraint has to account for deleted rows, or a deleted record blocks reuse of its name.
- Foreign keys no longer protect you: a live row can point at a soft-deleted one. Decide for each relationship whether deletion cascades, blocks, or leaves a placeholder.
- Tables grow, and indexes carry dead rows. Partial indexes that cover only live rows help.
- Counts, sums and exports need the filter too. Reporting queries written outside the application are where deleted data usually resurfaces.

## Alternatives

- **Hard delete plus an archive table**: move the row to a separate table on deletion. Queries on the main table stay simple, and undo is a move back.
- **Hard delete plus a tombstone table**: keep only the ID and deletion time, so other systems can still learn of the deletion.
- **Event sourcing**: deletion is one more event in the log. Only worth it if the system is already built that way.
