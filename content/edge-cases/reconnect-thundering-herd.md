---
title: Every client reconnects at the same instant after a restart
summary: When a server restarts, all of its clients reconnect and catch up at once, which can overload the servers that remain. Reconnects need randomised backoff and servers need to drain gradually.
applies_to:
  - components/realtime-delivery
  - patterns/exponential-backoff
level: should
scale: medium
---

## Scenario

A deploy restarts a server holding 5,000 connections. All 5,000 clients notice within the same second and reconnect immediately. Each reconnect means authentication, a permissions lookup and a catch-up query. The remaining servers slow down under the burst, some of the new connections time out, those clients retry, and the system oscillates for minutes after a deploy that took seconds.

## Expected behavior

- Clients wait a random delay before their first reconnect attempt, spread over several seconds, and back off exponentially with jitter after failures.
- A client does not reset its backoff until a connection has stayed up for a while.
- Servers shutting down stop accepting new connections, then close existing ones in batches over a drain period rather than all at once.
- Catch-up on reconnect is cheap: bounded per conversation and served from an index.
- The server can refuse connections with a "come back in N seconds" signal when it is overloaded, and clients honour it.

## Why it matters

The failure is self-inflicted and happens on every deploy, which trains a team to deploy less often. It is also invisible at small scale and arrives suddenly as the number of connections grows.

## How to verify

- In a client test with a fake clock, close the connection and assert the first reconnect delay is random within the expected range, and that repeated failures grow the delay up to the cap.
- Load test: open several thousand connections, restart a server, and check that the connection rate on the others stays under a set limit and error rates stay flat.
