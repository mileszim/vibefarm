---
title: Transactional outbox
summary: Recording the messages a change needs to send in the same database transaction as the change itself, and sending them afterwards, so the database and the outside world cannot disagree about what happened.
status: draft
tags: [reliability, messaging, consistency]
sources:
  - title: "microservices.io: Transactional outbox"
    url: https://microservices.io/patterns/data/transactional-outbox.html
uses:
  - ref: patterns/idempotency-keys
    need: required
    note: The outbox delivers at least once, so every consumer needs the outbox row's ID to discard duplicates.
---

## Problem

A request changes the database and also needs to tell something else: publish to a broker, push to connected clients, update a search index, call a webhook. These are two systems, and there is no transaction spanning both.

Send first, and the database commit may fail: the world heard about something that never happened. Commit first, and the process may crash before sending: something happened and the world never hears.

## Approach

Make telling the world part of the database write.

- **Insert a row into an outbox table in the same transaction** as the change. The row holds the event type, the payload and a unique ID. Either both commit or neither does.
- **A separate relay reads the outbox and sends**, marking each row done once the destination acknowledges it. The relay can poll, or follow the database's change stream.
- **Delivery is at least once.** The relay can crash after sending and before marking, and will send again. Consumers use the row's ID to ignore repeats.
- **Preserve order where it matters** by having the relay process rows for the same stream in insertion order, one at a time. Rows for different streams can go in parallel.
- **Clean up.** Delete or archive sent rows on a schedule.

## Trade-offs

- Delivery is slightly delayed: by the polling interval, or by the change stream's lag. For realtime features, wake the relay right after commit and let polling be the safety net.
- The outbox is a queue inside your database. A stuck destination makes it grow, and a busy one adds write load. Watch its depth and the age of its oldest row.
- One poison row can block everything behind it in its stream. After a number of failures, move it aside and raise an alert.

## Alternatives

- **Send after commit, in process, and accept rare loss.** Reasonable on a single server when the receivers can recover on their own, for example realtime clients that catch up by sequence number on reconnect. Be explicit that this is the choice.
- **Change data capture** reads the database's replication log and derives events from table changes, with no outbox table. Powerful, and it ties consumers to your table layout.
- **Use the database as the queue**: if the consumer can read from the same database, a jobs table is the outbox and the queue in one.
