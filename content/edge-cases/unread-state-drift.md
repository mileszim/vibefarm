---
title: Unread counts drift away from reality
summary: Unread state should be a per-person read position that only moves forward, with counts derived from it. Stored counters that are incremented and decremented drift, and badges get stuck.
applies_to:
  - recipes/team-messaging
level: should
---

## Scenario

A channel shows a badge of 2, and opening it shows nothing new. Causes that all occur in practice:

- A counter was incremented for a message that was then deleted, and never decremented.
- A phone that had been offline came back and sent "read up to message 50" after the laptop had already recorded "read up to message 80". The position moved backwards and thirty messages became unread again.
- The person's own message, sent from another device, was counted as unread.
- Two messages arrived at once and one increment was lost.
- Someone joined a channel with ten thousand existing messages and was shown ten thousand unread.

## Expected behavior

- Each membership stores the sequence number the person has read up to. Unread means the conversation's latest sequence is greater than that.
- An update to the read position is applied only if it is greater than the stored value. The one exception is an explicit "mark as unread from here".
- Unread counts are computed from the position, or cached and recomputed from it. They are never the only record.
- Deleted messages and the person's own messages do not count.
- Joining sets the read position to the current latest.
- A change of read position is sent to the person's other devices, so badges clear everywhere.
- Mention counts are derived the same way: mentions with a sequence above the read position.

## Why it matters

The unread badge is the feature people look at most. A badge that will not clear makes people distrust it, and then they miss things.

## How to verify

- Record "read up to 80", then "read up to 50". The stored position is 80.
- Post two messages to a channel, delete one. The other member's unread count is 1.
- Post from device A. Device B of the same person shows no unread for that channel.
- Join a channel with existing history. Unread is zero.
