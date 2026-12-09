---
title: Exponential backoff with jitter
summary: Retrying a failed operation after delays that grow each time and include randomness, so a struggling service gets room to recover instead of a synchronised wave of retries.
status: draft
tags: [reliability, retries, networking]
sources:
  - title: "AWS Architecture Blog: Exponential Backoff And Jitter"
    url: https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/
    note: Simulations comparing jitter strategies. The source of the "full jitter" recommendation.
---

## Problem

When something fails, retrying immediately usually fails again and adds load to whatever is already struggling. Retrying on a fixed delay is not much better: every client that failed at the same moment retries at the same moment, again and again.

## Approach

Wait longer after each failure, and randomise the wait.

- **Grow the ceiling**: a base delay doubled on each attempt, up to a cap. For example 1 second, 2, 4, 8, up to 60.
- **Pick a random delay between zero and the ceiling** ("full jitter"). Without randomness, clients stay synchronised however long they wait. Adding a small random amount to a fixed delay is not enough.
- **Stop eventually.** A maximum number of attempts or a maximum total time, after which the operation is reported as failed or parked for a person to look at.
- **Reset after sustained success**, not after the first successful call. A connection that opens and drops straight away should not reset the delay.
- **Only retry what can succeed.** Timeouts, connection errors, 429 and 5xx responses are worth retrying. A 400 or a 403 will fail the same way every time.
- **Obey the server when it tells you how long to wait**, such as a Retry-After header.
- **The retried operation must be safe to repeat**, which usually means an idempotency key.

## Trade-offs

- Backoff trades latency for stability. For an interactive action, a couple of quick retries and then an error the person can act on is better than a silent minute of waiting.
- Retries at several layers multiply. Three retries in the client, the gateway and the service is 27 attempts. Retry at one layer.
- Long backoff hides outages from the people waiting. Show that the system is retrying, and offer "try now".

## Alternatives

- **Circuit breaker**: after repeated failures, stop calling for a while and fail fast. Complements backoff when many callers share one dependency.
- **Retry budget**: cap retries at a fraction of total requests, so retries can never become most of the load.
