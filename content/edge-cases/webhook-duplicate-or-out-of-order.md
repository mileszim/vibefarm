---
title: A webhook arrives twice, or after a newer one
summary: Webhook delivery is at least once and unordered. Every event needs a stable ID and an occurred-at time or version, so receivers can discard duplicates and ignore stale updates.
applies_to:
  - components/webhook-delivery
level: must
---

## Scenario

A receiver takes eleven seconds to respond. The sender times out at ten and schedules a retry, although the receiver did process the event. The retry delivers it again, and the receiver creates a second ticket.

Or: "issue updated to in progress" fails and is retried a minute later. Meanwhile "issue updated to done" is delivered successfully. The retry then arrives, and the receiver sets the issue back to in progress.

## Expected behavior

As the sender:

- Each event has a unique ID that is the same on every delivery attempt, sent in a header and in the body.
- Each event carries the time it occurred, separate from the time of the attempt, and where it describes a resource, a version number or the resource's updated-at.
- Documentation states plainly that events can be delivered more than once and in any order.
- Retries for one endpoint do not block newer events for the same endpoint indefinitely.

As a receiver, which is also you whenever you accept webhooks from others:

- Record processed event IDs with a unique constraint, in the same transaction as the processing, and acknowledge duplicates with success.
- Ignore an update whose version or occurred-at is older than what is stored.
- Respond quickly: store the event, acknowledge, and process afterwards.

## Why it matters

Every webhook system behaves this way, including those from the largest providers. Receivers that assume exactly-once, in-order delivery work in testing and corrupt data in production, under exactly the slow or failing conditions that cause retries.

## How to verify

- Deliver the same event twice to a receiver. Its side effect happens once and both requests get a success response.
- Deliver version 3 of a resource, then version 2. The receiver's state reflects version 3.
- Make a test endpoint time out on the first attempt. The retry carries the same event ID.
