---
title: Editing a message changes who is mentioned
summary: When an edit adds or removes a mention, notifications and unread mention counts need to follow the edit, without notifying again the people who were already mentioned.
applies_to:
  - recipes/team-messaging
level: should
---

## Scenario

Someone posts "can you look at this?" and realises they forgot to say who. They edit it to add a mention of a colleague. If mentions are only processed when a message is created, the colleague is never told.

The reverse: someone mentions the wrong person, then edits to fix it. The wrong person keeps a mention badge pointing at a message that no longer mentions them, and the right person gets nothing.

A third: someone edits a typo in a message that mentions five people. All five are notified a second time.

## Expected behavior

- Mentions are stored as structured data on the message, resolved to member IDs when it is saved, not re-parsed from text on display.
- On edit, compare the old and new sets of mentioned people.
- People newly mentioned are treated as mentioned now: notified, and their mention count goes up.
- People no longer mentioned have their mention count corrected, and any unsent notification is cancelled.
- People mentioned both before and after get nothing new.
- Deleting a message is the same as removing all its mentions.

## Why it matters

Forgetting the mention and adding it by edit is extremely common. If it silently does nothing, people learn to delete and re-post instead, which breaks threads and reactions.

## How to verify

- Post without a mention, edit to add one. The mentioned person's count goes up by one and one notification is produced.
- Post with a mention, edit to remove it. The count goes down and no badge remains.
- Post with a mention, edit unrelated text. No additional notification.
