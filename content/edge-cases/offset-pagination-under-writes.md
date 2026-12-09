---
title: Pages repeat or skip items while the list is changing
summary: Offset-based paging shows duplicates when items are added and skips items when they are removed between page requests. Lists that change while being read must page by cursor.
applies_to:
  - patterns/cursor-pagination
level: must
when: the list can change while someone is paging through it
---

## Scenario

Someone scrolls up through a busy channel. The client has loaded the newest 50 messages and asks for "offset 50, limit 50". In the meantime three new messages arrived, so what used to be positions 47 to 49 are now positions 50 to 52, and they come back again at the start of the next page. The client shows three messages twice, or its list component fails on duplicate keys.

In the other direction: a moderator deletes two messages while someone is paging, and two messages are never shown to that reader at all. Nothing signals that they were skipped. In an export or a sync job, that is silent data loss.

## Expected behavior

- History is requested relative to an item: "50 before sequence 1,280".
- The server's query is a range condition on an indexed, unique, unchanging key.
- New items arriving at the head do not affect pages further back.
- Clients merge pages by ID, so receiving an item twice is harmless.
- Background jobs that walk an entire table, such as exports, reindexing and migrations, also page by key, never by offset.

## Why it matters

The bug only shows under concurrent activity, so it passes every test written against a static fixture and appears in the busiest channels in production. In batch jobs it causes records to be missed without any error.

## How to verify

- Load a page, insert several items at the head, load the next page. No item appears in both.
- Load a page, delete items from it, load the next page. No item is skipped.
- Walk a large table with the batch-job pager while another process inserts and deletes rows. Every row that existed throughout is visited exactly once.
- Check the query plan for a deep page. It uses the index and does not scan skipped rows.
