---
title: Presence and typing indicators swamp the realtime system
summary: Presence and typing signals are far more numerous than messages. They need to be throttled, sent only to people who can currently see them, never stored, and safe to drop.
applies_to:
  - recipes/team-messaging
  - components/realtime-delivery
level: should
scale: medium
when: you show who is online or who is typing
---

## Scenario

In a workspace of 2,000 people, each person opening or closing a laptop produces a presence change. Sent to everyone, that is 2,000 recipients per change and millions of events an hour, almost none of which anyone looks at. Typing indicators are worse: one event per keystroke, to every member of a channel with 800 people.

Smaller failures: a "typing…" indicator that never goes away because the stop event was lost. Someone shown as online for hours after closing their laptop. Presence flickering as a phone switches networks.

## Expected behavior

- Presence and typing are ephemeral: not written to the main database, no sequence number, not part of catch-up.
- Clients subscribe to presence only for people currently on screen, such as the open conversation and visible sidebar entries, not the whole workspace.
- Typing is sent at most once every few seconds per person per conversation, and only to connections that have that conversation open.
- A typing indicator expires on the receiving client after a few seconds without renewal. Correctness never depends on a "stopped typing" event arriving.
- Presence is derived from connection heartbeats with a grace period, so a brief reconnect does not show as going offline and back.
- Above a channel-size threshold, typing indicators are turned off.
- Under load, these events are the first thing the server drops.

## Why it matters

These features look trivial and are the largest source of realtime traffic in a chat system. Built naively, they set the capacity limit for the whole service.

## How to verify

- Hold a key down in a client test for ten seconds. Only a handful of typing events are sent.
- Send one typing event and nothing else. The indicator disappears on the receiver within the expiry time.
- Drop a connection and restore it within the grace period. No presence change reaches observers.
- A connection without a conversation open receives no typing events for it.
