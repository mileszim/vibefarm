---
title: A retried send posts the message twice
summary: When a send times out and the client retries, the server must recognise the retry and return the original message instead of creating a second one.
applies_to:
  - recipes/team-messaging
  - patterns/idempotency-keys
level: must
---

## Scenario

Someone on a train presses send. The request reaches the server and the message is stored, but the response is lost when the connection drops. The app shows "failed, retrying" and sends again when the signal returns. Or the person taps retry themselves. Or they double-click the send button.

## Expected behavior

- The client creates an ID for the message when the person presses send, keeps it with the pending message, and sends the same ID on every attempt.
- The server has a unique constraint on author and client ID. A second request with the same pair stores nothing new and responds with the message that already exists, with a success status.
- The realtime event for the message carries the client ID, so the sender's own client can match it to the pending message on screen rather than showing it twice.

## Why it matters

Duplicate messages are the most visible bug a chat tool can have, and they appear exactly when the network is bad, which is when people are already frustrated. Removing duplicates afterwards is not possible without guessing.

## How to verify

- Send the same request twice with the same client ID. Exactly one message exists and both responses describe it.
- Send the same request ten times at once. Still exactly one message, and no request fails with a server error.
- Drop the response to a send in a client test and let it retry. The conversation shows one message, not a pending copy and a delivered copy.
