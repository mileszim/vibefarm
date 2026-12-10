---
title: Deleted content survives in search, caches and previews
summary: Deleting or editing a record must remove the old content from every copy made of it, including search indexes, caches, link previews, notification text and exports.
applies_to:
  - patterns/soft-deletion
  - components/full-text-search
  - recipes/team-messaging
  - components/context-retrieval
  - components/semantic-retrieval
  - components/decision-lineage
level: must
---

## Scenario

Someone pastes a password into a channel and deletes the message ten seconds later. The message disappears from the channel. It is still in the search index, so searching for "password" shows it in a snippet. It is still in the email notification already queued for a mentioned colleague. It is in the thread preview cached on the parent message, in the "last message" line of the channel list, and in the nightly export. A week later, the AI assistant built into the product quotes it in an answer, because the retrieval index it searches still holds the message's text and embedding.

The same applies to edits: the old text of an edited message remains searchable.

## Expected behavior

- Deletion and edit are published as events, and every system holding a copy of the content subscribes: search index, passage and embedding stores, caches, denormalised previews, unsent notifications.
- The primary row's content is blanked at deletion time, not just flagged, unless a retention policy explicitly requires keeping it.
- There is a written list of every place message content is copied to. Adding a new copy means adding it to the deletion path.
- Queued notifications re-read the message when they are sent, and are dropped if it is gone.
- What cannot be recalled is stated honestly: a push notification already on a phone, an email already delivered, a backup.

## Why it matters

People delete things because they should not have been shared. A deletion that only hides the message from the main view gives a false sense that the problem is fixed.

## How to verify

- Post a message with a unique word, delete it, search for the word. No hits.
- Edit a message to remove a unique word, search for it. No hits.
- Post a message that mentions someone, delete it before the notification delay elapses. No notification is sent.
- Delete the most recent message in a channel and in a thread. The channel list and thread preview no longer show its text.
