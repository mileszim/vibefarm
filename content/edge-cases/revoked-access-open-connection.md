---
title: Revoked access keeps flowing over an open connection
summary: A person removed from a channel, or deactivated entirely, must stop receiving its events immediately, even though their realtime connection was authorised when it opened.
applies_to:
  - components/realtime-delivery
  - components/access-control
level: must
---

## Scenario

An employee is let go at 10:00. Their account is deactivated at 10:01. Their laptop is still open with a live connection that was authenticated that morning. Nothing closes that connection, so new messages in every channel keep arriving on their screen for as long as the tab stays open.

The quieter version: someone is removed from a private channel while it is open in front of them, and continues to see the conversation about why.

## Expected behavior

- Removing a person from a channel stops delivery of that channel's events to all of their connections before the removal is reported as complete.
- Deactivating a person, signing them out everywhere, or revoking a session closes every connection belonging to it.
- With more than one server, the revocation is broadcast so the server holding the connection acts on it.
- The client reacts to the removal: it drops the channel and its cached messages from view.
- As a backstop, connections re-validate their session periodically, so a missed revocation is bounded to minutes, not days.

## Why it matters

Permission checks on ordinary requests run on every request, so revocation there is automatic. A long-lived connection is checked once. This is a confidentiality failure that happens at the moments an organisation cares most about, and nobody notices it in testing because the person being removed is rarely watching.

## How to verify

- Open a connection as a member, remove them from the channel, post a message. The connection receives nothing for that channel.
- Open a connection, deactivate the account. The connection is closed by the server within a second or two.
- Repeat both with the connection held by a different server from the one handling the removal.
