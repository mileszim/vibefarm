---
title: A notification arrives for something already read
summary: Push and email notifications should be delayed briefly and cancelled if the person reads the item on another device first, and already-delivered ones should be cleared.
applies_to:
  - components/notifications
level: should
---

## Scenario

Someone is at their desk in an active conversation. Every reply they have just read on their laptop also buzzes their phone a moment later. At the end of the day there are thirty notifications on the lock screen for messages they answered hours ago, and an email digest repeating them.

## Expected behavior

- If the person is active in the application and the item is in the view they are looking at, no push is sent.
- Otherwise, a push is scheduled after a short delay, a few seconds to a minute. Email waits longer, several minutes or more.
- When the delay ends, the job checks the person's read state. If they have read past the item, it is dropped.
- When the person reads an item on any device, notifications already shown for it on their other devices are withdrawn, using the platform's mechanism for removing or replacing a delivered notification.
- The badge count on the app icon is set from the server's unread state, not incremented on each push.
- "Active" has a timeout. A laptop left open on a desk overnight stops suppressing mobile pushes after a few minutes without input.

## Why it matters

Redundant notifications teach people to ignore all notifications, or to turn them off, and then the one that mattered is missed. This is the difference between a chat tool people leave notifications on for and one they mute.

## How to verify

- Trigger a notification, mark the item read before the delay elapses. Nothing is sent.
- Trigger a notification with no activity. It is sent after the delay.
- With a delivered notification on one device, read the item on another. A clear instruction is sent to the first.
- Mark a client idle beyond the timeout and trigger a notification. It is sent.
