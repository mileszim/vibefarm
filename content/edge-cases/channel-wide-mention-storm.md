---
title: One channel-wide mention notifies thousands of people
summary: Mentions that target everyone in a channel need a confirmation step, a permission, and batched delivery, or one careless message interrupts the whole company and floods the notification queue.
applies_to:
  - recipes/team-messaging
level: should
scale: medium
when: you support mentions that target a whole channel or group
---

## Scenario

Someone types a channel-wide mention in the company-wide announcements channel to ask if anyone has seen their umbrella. Four thousand phones buzz. The notification queue receives four thousand jobs at once, and the direct message someone else sent a second later is delivered two minutes late because it is behind them. Forty people reply in the channel to complain, and several of them use the channel-wide mention too.

## Expected behavior

- Above a threshold of members, the composer asks for confirmation and states how many people will be notified, across how many timezones if that is known.
- Who may use channel-wide mentions is a permission, configurable per workspace or per channel. Large announcement channels often restrict it to admins.
- A distinction exists between "everyone in the channel" and "everyone currently active", and the second does not send mobile pushes.
- Fan-out to many recipients is done in batches on a lower-priority queue, so it cannot delay notifications for direct messages and personal mentions.
- Do-not-disturb and per-channel mute settings apply to channel-wide mentions like any other.
- Channel-wide mentions inside thread replies are ignored or notify only the thread's followers.

## Why it matters

A single message can generate more notification work than an hour of normal traffic. Without limits, the feature is an accidental denial of service that any member can trigger.

## How to verify

- In a channel above the threshold, posting a channel-wide mention without confirmation is rejected by the server, not only by the interface.
- A member without the permission posts one. The message is stored but nobody is notified, and the author is told.
- Queue a large fan-out, then a direct message notification. The direct message is delivered first.
