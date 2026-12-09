---
title: Realtime delivery
summary: Pushing changes to connected clients as they happen, over WebSockets or server-sent events, in a way that survives disconnects, restarts and revoked access.
status: draft
tags: [realtime, websockets, sync]
sources:
  - title: "HTML Living Standard: Server-sent events"
    url: https://html.spec.whatwg.org/multipage/server-sent-events.html
    note: Defines Last-Event-ID, the built-in form of resume-from-position.
uses:
  - ref: patterns/event-sequencing
    need: required
    note: Each stream of events carries a sequence number so a client can tell what it missed and ask for exactly that.
  - ref: patterns/exponential-backoff
    need: required
    note: Clients reconnect with growing, randomised delays.
  - ref: patterns/transactional-outbox
    need: recommended
    scale: medium
    note: With more than one server, events reach other servers through a broker, and the outbox keeps the database and the broker from disagreeing.
---

## What it does

Keeps what a person sees on screen in step with the server without them refreshing. The server holds a long-lived connection per client and sends an event whenever something that client is allowed to see changes.

## Behavior

- **The connection is an optimisation, the database is the truth.** Anything delivered over the connection must also be retrievable by a normal request. A client that was offline for a week and a client that never disconnected end up in the same state.
- **Events are small and say what changed.** A message was created, with its sequence number and content. A client applies events in sequence order and ignores any it has already applied.
- **Reconnect means catch up.** On connecting, the client says the last sequence number it has for each stream it cares about. The server replies with what is missing, or tells the client the gap is too big and it should reload that stream from history.
- **Subscriptions are authorised, and stay authorised.** The server decides which streams a connection receives from the person's current permissions. When permissions change, the server updates or closes affected connections.
- **Heartbeats in both directions.** Proxies and mobile networks silently drop idle connections. A ping every 20 to 30 seconds, and closing a connection that misses two, keeps both sides honest about whether the connection is alive.
- **A slow client must not hold up others.** Each connection has a bounded send buffer. When it overflows, close the connection and let the client catch up on reconnect, rather than buffering without limit.
- **Ephemeral signals are separate.** Typing and presence are not stored, have no sequence number, and can be dropped under load without anyone catching up on them.

## Decisions

- **WebSocket or server-sent events.** Server-sent events are simpler, work through more proxies, and reconnect by themselves with a resume position. Use WebSockets when clients send a high volume of small messages upstream, or when you need binary frames. Sending over ordinary requests and receiving over server-sent events is a sound default.
- **What a client subscribes to.** One connection carrying everything the person can see is simplest. Per-stream subscriptions reduce traffic for people in hundreds of streams but make permission changes more intricate.
- **How far back catch-up goes.** A bounded window, such as the last few hundred events per stream, and a full reload beyond it.

## Operating it

- With one server, fan-out is a loop over connections in memory. With more than one, every server needs to hear about every event: a publish-subscribe channel in your database or cache is enough long before a dedicated broker is.
- Deploys close every connection on the server being replaced. Drain gradually, and make sure clients spread their reconnects.
- Watch: open connections per server, reconnects per minute, catch-up requests that fall back to full reload, send-buffer overflows.
- Connections authenticate when they open. Decide what happens when the session behind an open connection expires or is revoked, and test it.
