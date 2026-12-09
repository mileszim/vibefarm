---
title: Notification text travels through third parties and onto lock screens
summary: Push and email notifications carry message content through outside providers and display it on locked devices. Decide deliberately how much content they include, and let administrators restrict it.
applies_to:
  - components/notifications
level: consider
---

## Scenario

A company builds its own messaging tool so that internal conversations stay on its own infrastructure. Push notifications include the sender and the full message text. That text now passes through the mobile platform's push service, is stored by it until delivery, and appears on the lock screen of a phone lying on a table in a meeting with a customer. Email notifications place the same text in a mailbox with a different retention policy from the chat system, where "deleted" messages remain indefinitely.

## Expected behavior

There is no single right answer. The expectation is that a choice was made rather than inherited from a default.

- A workspace-level setting controls notification detail: full content, sender only, or a generic "you have a new message".
- With content hidden, the push carries only an identifier. On platforms that allow it, the app fetches and decrypts the content on the device.
- Email notifications follow the same setting, and can be turned off entirely for a workspace.
- Private channels and direct messages can be given stricter defaults than public channels.
- Documentation for administrators states where message content can end up outside the system.

## Why it matters

Keeping data in-house is a common reason to build rather than buy, and notifications are the usual way that goal is quietly defeated. It also determines whether deleting a message can be effective at all.

## How to verify

- With the setting on "sender only", capture the payload sent to the push provider and the outgoing email. Neither contains the message text.
- Change the setting. Notifications queued afterwards use the new level.
