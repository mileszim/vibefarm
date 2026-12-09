---
title: Events sent while a client was disconnected are never delivered
summary: After any disconnect, a client must fetch what it missed by sequence number before trusting the live stream again. Otherwise conversations silently have holes.
applies_to:
  - components/realtime-delivery
  - patterns/event-sequencing
level: must
---

## Scenario

A laptop sleeps for ten minutes, or a phone moves from wifi to mobile data and is offline for four seconds. The connection re-opens and new events flow again. Everything that was sent during the gap was pushed to a connection that no longer existed. The client shows a conversation with messages missing from the middle, and nothing indicates that anything is wrong.

A subtler form: the client loads history over a normal request, then opens the connection. A message sent between those two steps is in neither.

## Expected behavior

- The client tracks the highest sequence number it has applied for each conversation.
- On every connect, including the first, it tells the server those positions, or asks for everything after them, and applies the result before or together with live events.
- Events at or below the known position are ignored, so overlap between catch-up and the live stream is harmless.
- If the gap is larger than the server is willing to replay, the server says so and the client reloads that conversation from history.
- If a live event arrives with a sequence number more than one above the last, the client treats it as a gap and fetches the missing range.
- Catch-up covers edits and deletions, not only new messages.

## Why it matters

Brief disconnects are constant on mobile networks and laptops. Without catch-up, every one of them risks losing messages on screen, and people learn they need to refresh to be sure they have seen everything.

## How to verify

- Connect a client, cut the connection, post three messages and delete an older one, reconnect. The client's state matches a fresh load.
- Post a message between the client's history request and its connection opening. It appears.
- Deliver events 5 then 7 to a client. It requests 6 and ends with all three in order.
