---
title: One dead webhook endpoint backs up delivery for everyone
summary: A slow or failing endpoint must be isolated, retried with backoff, and eventually disabled with a notice to its owner, so it cannot consume the delivery workers or pile up events without limit.
applies_to:
  - components/webhook-delivery
  - patterns/exponential-backoff
level: should
---

## Scenario

A team registers a webhook to a staging server and later shuts that server down. Every event now waits for the full timeout before failing. With a shared pool of delivery workers, a busy period fills the pool with requests to the dead endpoint, and deliveries to healthy endpoints are delayed by minutes. The retry queue for the dead endpoint grows by thousands of events a day. Nobody is told.

## Expected behavior

- Timeouts are short: a few seconds to connect, around ten for the response.
- Concurrency is limited per endpoint, so one endpoint can occupy only a small share of the workers.
- Failures are retried with exponential backoff and jitter, for a bounded period.
- After sustained failure, such as every attempt failing for a day or a number of consecutive failures, the endpoint is disabled automatically. New events for it are not queued, or are kept only briefly.
- The person who configured the endpoint, and workspace administrators, are notified when it starts failing persistently and again when it is disabled.
- The endpoint's settings page shows recent attempts with status and duration, and offers re-enable and resend.
- An endpoint returning 410 Gone is disabled at once.

## Why it matters

Webhook endpoints are abandoned all the time, since they outlive the projects they were set up for. Without isolation and automatic disabling, the cost of each abandoned endpoint is paid by every other integration.

## How to verify

- Register one endpoint that never responds and one that responds immediately. Under load, the healthy endpoint's delivery latency stays flat.
- Fail an endpoint continuously with a fake clock. Retries follow the backoff schedule, the endpoint becomes disabled at the threshold, and a notice is created for its owner.
- Re-enable it. New events are delivered again.
