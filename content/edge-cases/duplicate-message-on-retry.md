---
title: A retried create makes a second copy
summary: When a request that creates something times out and is retried, the server must recognise the retry and return what it already created instead of creating it again. This holds whether the retry comes from a person, an app or another system.
applies_to:
  - patterns/idempotency-keys
  - recipes/team-messaging
level: must
---

## Scenario

Someone on a train presses send on a chat message. The request reaches the server and the message is stored, but the response is lost when the connection drops. The app shows "failed, retrying" and sends again when the signal returns. Or the person taps retry themselves. Or they double-click the send button. The conversation now shows the message twice.

The same happens to anything created by a request that can be repeated:

- A form submitted twice because the first submit seemed to do nothing.
- A monitoring alert, an incoming email or a webhook from another system delivered twice, because the sender did not get an acknowledgement in time. Each delivery opens its own record, so one outage becomes two incidents.
- A background job that creates something, crashes after the insert but before marking itself done, and runs again.

## Expected behavior

- The caller creates a key for the operation when the person acts, keeps it with the pending item, and sends the same key on every attempt. A chat client creates it when send is pressed. A form creates it when the form is shown.
- When the caller is another system, the key is that system's own identifier for the event, such as the alert ID, the email's Message-ID or the webhook's delivery ID, scoped to the source it came from. A hash of the content is not a key: two genuinely separate alerts can have the same text.
- The server has a unique constraint on the key together with its scope, such as the author, the account or the source. A second request with the same key stores nothing new and responds with the item that already exists, with a success status.
- Whatever creating the item sets off, such as notifications, realtime events, webhooks and automation, happens once, for the first request only.
- When the creator's screen shows the item before the server confirms it, as a chat client does with a message being sent, the realtime event for the item carries the key. The client replaces its pending copy instead of showing two.

## Why it matters

Duplicates appear exactly when the network or another system is struggling, which is when people are already frustrated. In chat a message posted twice is the most visible bug the tool can have. Elsewhere it costs more: two incidents for one outage split the response between two groups of people. Removing duplicates afterwards is not possible without guessing which ones were intended.

## How to verify

- Send the same create request twice with the same key. Exactly one item exists and both responses describe it.
- Send the same request ten times at once. Still exactly one item, and no request fails with a server error.
- Deliver the same event from another system twice, with the same identifier. One item is created, and notifications and other side effects happen once.
- In a client test, drop the response to a create and let the client retry. The screen shows one item, not a pending copy and a confirmed copy.
