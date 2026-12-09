---
title: Mentioning someone who cannot see where they were mentioned
summary: A mention of a person who has no access to the conversation, issue or document it was written in must not send them its content. The author is told the person cannot see it and is offered a way to give them access.
applies_to:
  - components/notifications
  - recipes/team-messaging
level: must
---

## Scenario

In a private channel about a reorganisation, someone writes "we should tell @dana before Friday". Dana is not in the channel. If mentions always notify, Dana receives a push notification containing that sentence, from a channel she was deliberately not invited to.

The same happens wherever people can be mentioned in something not everyone can see: a comment on an issue in a private project, a page in a restricted space, a thread in a channel the person has left. It applies to guests who can see only part of a workspace, to deactivated people, and to anything else that notifies the way a mention does, such as assigning a task to someone or subscribing them to updates.

## Expected behavior

- Before any notification is sent, the recipient's access to the content is checked, at the time of sending. No access means no notification, nothing in their mention list or inbox, and no preview of the text anywhere they can reach.
- Autocomplete in the composer distinguishes people who can see the content from people who cannot.
- After posting, the author sees a private notice that the mentioned person cannot see it, with an option to give them access, such as inviting them to the channel or adding them to the project, if the author is allowed to.
- If the person is given access later, whether they then see the earlier mention follows the same rule as the rest of the history they gain, such as a channel's history-visibility setting.
- Where the content is open to everyone in the organisation, such as a public channel or a project anyone can join, the choice is a product decision: notify and let them join, or do not notify. Where it is private, it is not a choice.

## Why it matters

The notification pipeline is a second route to content, and it is easy to guard the main view and forget the route that pushes text straight to someone's phone or inbox. Once a notification is delivered, it cannot be taken back.

## How to verify

- Mention someone who has no access to private content, such as a private channel or an issue in a private project. No notification job is created for them, their mention count is unchanged, and no API they can call returns the content.
- The author receives a notice visible only to them.
- Mention a deactivated person. Nothing is sent.
- Mention someone who has access, then remove their access before the notification goes out. Nothing is sent.
