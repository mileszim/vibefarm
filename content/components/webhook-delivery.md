---
title: Webhook delivery
summary: Telling other systems that something happened by sending HTTP requests to URLs your users configure, with retries, signatures and protection against slow or hostile endpoints.
status: draft
tags: [webhooks, integrations, http]
sources:
  - title: Standard Webhooks
    url: https://www.standardwebhooks.com/
    note: A cross-vendor convention for webhook IDs, timestamps and signatures. Adopt it rather than inventing header names.
uses:
  - ref: patterns/idempotency-keys
    need: required
    note: Every event carries a unique ID that stays the same across retries, so receivers can discard duplicates.
  - ref: patterns/exponential-backoff
    need: required
    note: Failed deliveries are retried over hours to days with growing delays.
  - ref: patterns/transactional-outbox
    need: recommended
    note: The event to deliver is recorded in the same transaction as the change it describes, so neither can exist without the other.
---

## What it does

Lets an administrator register a URL and a set of event types. When a matching event happens, the system sends a signed HTTP POST describing it to that URL, and keeps trying until the receiver acknowledges it or a limit is reached.

## Behavior

- **Delivery is at least once.** A receiver may get the same event twice and must be able to tell. Exactly-once delivery over HTTP does not exist; say so in your documentation.
- **Order is not guaranteed.** Retries reorder events. Each payload carries the event's ID, the time it occurred, and enough of the current state, or a version number, for the receiver to ignore an older event that arrives late.
- **Every request is signed** with a secret unique to the endpoint, over the body and a timestamp, so receivers can check origin and reject replays. Secrets can be rotated with a period where both old and new are accepted.
- **Delivery is asynchronous and isolated per endpoint.** The action that caused the event never waits for a receiver. One slow or failing endpoint cannot delay deliveries to others.
- **Tight timeouts.** A few seconds to connect and ten or so for the response. Any 2xx status is success; the response body is ignored. Redirects are not followed.
- **Failing endpoints are eventually disabled**, with a notice to whoever configured them, and can be re-enabled by hand.
- **The destination is validated as hostile input.** A user-supplied URL can point at your own internal network.
- **A delivery log is visible to the endpoint's owner**: each attempt, the status, the duration, and a button to resend.

## Decisions

- **Thin or full payloads.** A thin payload says what changed and the receiver fetches the current state with its own credentials. That sidesteps ordering problems and avoids putting private content in a request to a URL you do not control. Full payloads are more convenient and are what most people expect.
- **How long to keep retrying.** A day is common for internal tools; three days for products with outside customers.
- **Payload versioning.** Changing the shape of a payload breaks receivers. Pin each endpoint to a version when it is created.

## Operating it

- Watch the delivery queue's depth and the age of its oldest item, per endpoint.
- Keep delivery logs for a bounded time; they contain payloads.
- Run deliveries from a network location that cannot reach internal services, if you can. It is the most robust defence against requests aimed at your own infrastructure.
