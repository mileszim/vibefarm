---
title: A scheduled message is sent after its author lost access
summary: A message composed now and sent later is authorised once, when it is written, and executed by a job that may run after the author was removed from the channel or deactivated. The send job must check the author's permission again at send time, and tell them privately if it fails.
status: draft
tags:
  - scheduled
  - permissions
  - revocation
  - messaging
  - jobs
applies_to:
  - recipes/team-messaging
  - components/access-control
level: must
when: you let people schedule a message to be sent later
---

## Scenario

Someone writes a message on Friday afternoon and schedules it for Monday at 09:00. Over the weekend they are removed from the channel, or their account is deactivated. On Monday the background job sends the message exactly as composed. It appears in the channel, notifications go out to its members, and it is attributed to a person who is no longer there. The author is never told.

A scheduled send is a write authorised in the past and executed in the future. It goes wrong for several distinct reasons:

- The permission check happened when the message was composed, and the job that sends it runs with no user session and repeats no check.
- The author's account was deactivated, and pending scheduled items were not part of what deactivation cancels.
- The author lost the role that allowed posting, such as posting rights in an announcements channel, while keeping their membership.
- The channel itself was deleted, archived or made private between composing and sending.
- The job fails the check but discards the item without telling the author, who believes the message went out and that everyone saw it.

## Expected behavior

- The send job checks the author's permission to write to the target channel against current state at the moment it runs, using the same check a live send uses.
- If the check fails, nothing is posted and no notification or mention is generated for anyone.
- The check at send time is the guarantee. Cancelling pending items when access is removed is a courtesy on top of it: it lets the author find out sooner, and it can be missed without anything being posted.
- When a person is removed from a channel or loses the right to post there, their pending scheduled messages for that channel are cancelled as part of the same operation. They stay listed for the author as cancelled, with the reason, so the text can be copied elsewhere.
- When a channel is deleted, archived or made private, the pending scheduled messages of everyone who can no longer post there are cancelled the same way.
- When an account is deactivated, all of its pending scheduled messages are cancelled. There is nobody to notify: the person can no longer sign in. See [A deactivated account leaves live access behind](/edge-cases/deactivated-user-loose-ends).
- An item that reaches the send job and fails the check there is marked failed, not retried, and the author gets a private notice naming the reason.
- Cancelled and failed items are kept for their author for a stated period, for example 30 days, and then deleted. They are never silently discarded.
- When the author still has permission, the message is posted exactly once, even if the job runs twice or is retried after a crash. See [A retried send posts the message twice](/edge-cases/duplicate-message-on-retry).
- The channel and author the job checks against come from the stored scheduled item, not from anything supplied at send time.

## Why it matters

Every revocation that happens between composing and sending is bypassed, so removal from a channel and deactivation stop being complete exactly when it matters. The content lands where the author can no longer read it, which means they cannot see the mistake and delete it themselves.

## How to verify

- Schedule a message a minute ahead as a channel member, then remove them from the channel. The item is listed for the author as cancelled, with the reason. Run the job: the channel gains no message and no notification is delivered.
- Repeat with the cancellation step disabled, so the item is still pending when the job runs. Nothing is posted, the item is marked failed, and the author gets a private notice.
- Schedule a message, deactivate the author, run the job. Nothing is posted and the item is cancelled.
- Schedule a message, then delete the channel, then run the job. Nothing is posted, and the author's item names the channel as the reason.
- Schedule a message, withdraw the author's posting permission without removing them, run the job. Nothing is posted.
- Schedule a message, leave the author's access intact, run the job twice. Exactly one message appears, attributed to the author.
