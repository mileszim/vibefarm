---
title: Notifications
summary: Telling a person that something needs their attention, through in-app badges, push, email or chat, according to their preferences and without telling them twice or telling them things they may not see.
status: draft
tags: [notifications, email, push]
uses:
  - ref: patterns/idempotency-keys
    need: recommended
    note: Each notification has a key derived from the event and the recipient, so a retried job cannot send the same notification twice.
  - ref: patterns/exponential-backoff
    need: required
    note: Push and email providers fail and rate-limit. Sends are retried with backoff from a queue, never inline in the request that caused them.
---

## What it does

Turns "something happened" into "these people are told, this way, at this time". It sits between the events an application produces and the channels that reach a person: an in-app indicator, a mobile or desktop push, an email, a message in another tool.

## Behavior

Three separate steps. Keeping them separate is most of the design.

1. **Who should know.** The application decides which people an event is relevant to and why: they were mentioned, it is their direct conversation, they follow this thread, they are assigned.
2. **Whether and how to tell each one.** Per recipient, apply their preferences, their do-not-disturb schedule in their own timezone, whether they are muted on this source, and whether they are currently looking at the thing. The outcome is a list of channels, possibly empty.
3. **Delivery.** A queued job per recipient and channel, retried on failure, with a record of what was sent.

Rules that hold across all three:

- **Check permission at send time, not at event time.** Between the event and the send, the recipient may have lost access. The payload is built from what the recipient can see when it is built.
- **Check again whether it is still needed.** If the recipient has already seen the thing, cancel. A short delay before push and a longer one before email makes this effective.
- **Never notify the actor about their own action.**
- **The in-app indicator is state, not a message.** Unread badges are computed from what the person has and has not read, so they clear on every device at once. They are not a queue of delivered notifications.
- **Collapse bursts.** Ten events from the same source in a minute are one notification with a count, not ten.
- **Dead destinations are removed.** A push token the provider reports as invalid, or an email address that hard-bounces, stops being used.

## Decisions

- **Defaults.** Notify on everything, or only on direct attention such as mentions and direct messages? Defaults matter more than the settings page, because most people never open it.
- **How fine-grained preferences are.** Global, per source, per event type. Each level multiplies test cases.
- **What goes in the payload.** Full content is convenient and puts that content on lock screens and in third-party systems. A generic "new message from Ada" is safer and less useful.
- **Digest or immediate** for email.

## Operating it

- Log every decision in step 2, including the decision not to send and why. "Why did I not get notified?" is the most frequent question, and it is unanswerable without this.
- Watch provider error rates and queue lag. A stalled queue that drains later sends a burst of stale notifications; put a maximum age on each job and drop what is too old.
- Provide a "send me a test notification" action. It settles most support conversations.
