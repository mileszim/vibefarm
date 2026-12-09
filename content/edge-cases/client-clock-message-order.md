---
title: Messages ordered by timestamp appear out of order
summary: Ordering by client or server timestamps puts messages in different orders for different people. Order must come from a sequence number the server assigns per conversation.
applies_to:
  - recipes/team-messaging
  - patterns/event-sequencing
level: must
---

## Scenario

Two people answer a question at nearly the same moment. One laptop's clock is 40 seconds fast. If messages sort by the time the client claims, the reply appears above the question for everyone. If they sort by server time and there are two servers whose clocks differ by a few milliseconds, two people can see the two answers in opposite orders. If two messages get the same timestamp, their order can change between page loads.

## Expected behavior

- The server assigns each message the next sequence number in its conversation, inside the transaction that stores it.
- Every client sorts by that number and nothing else. History queries order by it. Pagination cursors are it.
- Timestamps are stored and shown, and never compared for ordering.
- A message the sender has not yet had acknowledged is shown last, and moves to its real position when the server replies.

## Why it matters

A conversation where a reply comes before the thing it replies to changes meaning. And once clients and stored data rely on timestamp order, moving to sequence numbers means renumbering every existing conversation.

## How to verify

- Insert messages whose timestamps are deliberately out of step with the order they were inserted. History returns insertion order.
- Send messages concurrently from many clients to one conversation. Sequence numbers are unique with no gaps, and every client ends with the same order.
- Search the codebase for ordering by a created-at column on messages. There should be none.
