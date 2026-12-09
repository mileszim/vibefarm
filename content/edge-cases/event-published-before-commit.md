---
title: An event is announced for a change that never committed, or the reverse
summary: Publishing an event and committing the database change it describes are two steps. Publish only after commit, and have a way to recover events lost to a crash between the two.
applies_to:
  - patterns/transactional-outbox
  - components/realtime-delivery
level: must
---

## Scenario

Publishing inside the transaction: a handler inserts a message, publishes "message created" to connected clients, and then the commit fails on a constraint. Clients show a message that does not exist. When they reload, it vanishes. Or a client reacts to the event at once by fetching the message, and gets "not found" because the transaction has not committed yet.

Publishing after the commit: the commit succeeds and the process is killed by a deploy before the publish. The message exists and no connected client is ever told.

## Expected behavior

- Nothing outside the database is told about a change until the change is committed.
- Events are sent from a hook that runs after a successful commit, or from an outbox written in the same transaction.
- Events carry enough data that receivers do not need to read back immediately. Where they do read back, a "not found" on a just-announced item is retried briefly.
- For the crash window after commit, one of these is in place and it is a stated choice:
  - an outbox table and a relay, which guarantees delivery;
  - or receivers that detect the gap themselves, for example realtime clients noticing a missing sequence number on the next event or on reconnect.
- Search indexing, webhooks and notifications, which have no way to notice a gap, use the outbox or a periodic reconciliation against the database.

## Why it matters

Both orderings fail rarely and without errors, so the symptoms are reports of a phantom message, or of one that only appeared after a refresh. They cannot be reproduced on demand and are usually closed as unexplained.

## How to verify

- Force the commit to fail after the handler has run. No event is observed by a subscribed client.
- Kill the process between commit and publish, using a fault-injection hook, then restart. The event is delivered by the relay, or the client recovers the item through gap detection.
- Subscribe a client that fetches the item as soon as it hears of it. The fetch never fails.
