---
title: Idempotency keys
summary: Letting a caller safely repeat a request by attaching a unique key to it, so the server performs the operation once and returns the same result for every repeat.
status: draft
tags: [reliability, apis, retries]
sources:
  - title: "Stripe API reference: Idempotent requests"
    url: https://docs.stripe.com/api/idempotent_requests
    note: The widely copied reference design for an Idempotency-Key header.
---

## Problem

A client sends a request and the connection drops before the response arrives. The client cannot tell whether the server did the work. If it retries, the work may happen twice: two messages, two charges, two emails. If it does not retry, the work may not have happened at all.

## Approach

The caller generates a unique key for each logical operation, before the first attempt, and sends the same key on every retry of that operation. The server remembers which keys it has processed.

- **The key is created by the caller**, typically a random UUID, at the moment the person takes the action, and is stored with the pending operation so it survives an app restart.
- **The server enforces uniqueness in the database**, with a unique constraint on the key together with its scope, such as the user or account. A lookup followed by an insert is not enough, because two retries can arrive at the same moment.
- **A repeat returns the original outcome**: the same record, the same status. It is not an error.
- **The key and the work are committed together.** If the key is recorded in one transaction and the work done in another, a crash in between either loses the work or loses the protection.

Two common shapes:

- **The key is a column on the thing being created.** A message has a client-generated ID with a unique constraint. Simplest, and it lasts forever.
- **A separate table of keys and stored responses**, for endpoints that do more than create one row. Entries expire after a period, commonly 24 hours.

## Trade-offs

- A key reused with a different request body is a client bug. Detect it by storing a hash of the request alongside the key, and reject the mismatch rather than silently returning the old result.
- A separate key table needs expiry, and a retry that arrives after expiry will be performed again. Choose an expiry longer than any client's retry window.
- While the first request is still in progress, a second with the same key should wait or get a "still processing" response, not start the work again.

## Alternatives

- **Naturally idempotent operations.** "Set status to closed" can be repeated freely. Prefer designing operations this way where you can; keys are for operations that create or increment.
- **Deduplicating on content**, such as same author and same text within a few seconds. It blocks legitimate repeats and misses retries that arrive late. Avoid.
