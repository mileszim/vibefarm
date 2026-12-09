---
title: Mentioning someone who cannot see the channel
summary: A mention of a person who is not in the channel must not send them the message content. The author is told the person cannot see it and is offered a way to invite them.
applies_to:
  - recipes/team-messaging
  - components/notifications
level: must
---

## Scenario

In a private channel about a reorganisation, someone writes "we should tell @dana before Friday". Dana is not in the channel. If mentions always notify, Dana receives a push notification containing that sentence, from a channel she was deliberately not invited to.

The same applies to guests who can see only some channels, to deactivated people, and to mentions inside threads the person does not have access to.

## Expected behavior

- Before any notification is sent, the recipient's access to the message is checked. No access means no notification and nothing in their mention list.
- Autocomplete in the composer distinguishes members of the channel from non-members.
- After posting, the author sees a private notice that the mentioned person is not in the channel, with an option to invite them if the author is allowed to.
- If the person is invited later, whether they then see the earlier mention follows the channel's history-visibility rule.
- For public channels the choice is a product decision: notify and let them join, or do not notify. For private channels it is not a choice.

## Why it matters

The notification pipeline is a second route to content, and it is easy to guard the channel view and forget the route that pushes text straight to someone's phone.

## How to verify

- Mention a non-member in a private channel. No notification job is created for them, their mention count is unchanged, and no API they can call returns the message.
- The author receives a notice visible only to them.
- Mention a deactivated person. Nothing is sent.
