---
title: Team messaging
summary: Channel-based chat for a team or company, with direct messages, threads, mentions, search and notifications. The kind of tool usually bought as Slack, Microsoft Teams or Mattermost.
status: draft
tags: [communication, realtime, collaboration]
uses:
  - ref: components/authentication
    need: required
    note: People stay signed in for weeks on several devices at once, including phones that receive push notifications. Signing out, a password change and deactivation all have to reach every one of those sessions and push tokens.
  - ref: components/access-control
    need: required
    note: Membership is per channel and changes constantly. History, search, realtime delivery, files and notifications all have to agree on who can see what, at the moment of the read.
  - ref: components/realtime-delivery
    need: required
    note: New messages, edits, deletions, reactions and read state all travel as events on one ordered stream per channel.
  - ref: components/notifications
    need: required
    note: Mentions, direct messages and thread replies are what bring people back. Getting who-is-notified-about-what wrong is the most common reason people stop trusting a chat tool.
  - ref: components/file-attachments
    need: recommended
    note: A file inherits the visibility of the message it is attached to, including when that message is deleted or the reader leaves the channel.
  - ref: components/full-text-search
    need: recommended
    note: Chat becomes the company's memory. Search has to respect channel membership as it is now, not as it was when the message was indexed.
  - ref: components/webhook-delivery
    need: optional
    when: other systems need to react to messages, or you want bots and integrations
    note: Incoming webhooks post messages; outgoing webhooks tell other systems about them.
  - ref: components/audit-log
    need: recommended
    scale: medium
    note: Record membership changes, role changes, deletions by moderators, exports and retention changes. Do not copy message bodies into the log.
  - ref: patterns/idempotency-keys
    need: required
    note: Every message is sent with a client-generated ID so a retried send cannot post twice.
  - ref: patterns/event-sequencing
    need: required
    note: Order within a channel comes from a server-assigned sequence, never from timestamps.
  - ref: patterns/cursor-pagination
    need: required
    note: Channel history is paged by sequence number in both directions from any anchor message.
  - ref: patterns/soft-deletion
    need: recommended
    note: Deleted messages leave a tombstone so threads, replies and clients that already have the message stay consistent.
---

## What you are building

A place where a group of people talk in named channels and in private conversations, where the conversation is durable and searchable, and where each person can tell at a glance what is new for them.

The hard part is not sending a message. It is that the same message has to show up, in the same order, with the same visibility rules, in five places at once: the open channel on someone's screen, the history someone scrolls through next week, the unread badge, the search index, and the notification on a locked phone. Most of the bugs people remember are the places where those five disagree.

## Core capabilities

Baseline, even for ten people:

- **Workspaces, channels, direct messages.** Public channels anyone in the workspace can join, private channels by invitation, direct conversations between two or more people.
- **Messages** with text, edits, deletion, and a stable order.
- **Unread state** per person per conversation: where they read up to, and how many mentions since.
- **Mentions** of a person, and notifications for mentions and direct messages.
- **Realtime updates** with correct catch-up after being offline.
- **History** that loads in pages and can be opened at any message.

Usually wanted soon after:

- **Threads**: replies attached to a parent message, with their own unread state and their own followers.
- **Reactions**, **file attachments**, **search**, **link previews**.
- **Notification preferences**: per channel, do-not-disturb hours, mobile versus desktop.
- **Presence and typing indicators.**
- **Scheduled messages**: written now, sent later. A scheduled send is a queued write, so it goes through the same permission check as a live send at the moment it is sent, not only when it was written.

Only when the organisation is bigger:

- Channel-wide mentions with guard rails, user groups, guest accounts, retention policies, exports for legal requests, single sign-on with automated deprovisioning, an audit log.

## Data model

Names are illustrative. The relationships and invariants are what matter.

- **Workspace** has many **members**. A member has a role and a state (active, deactivated). Deactivation never deletes the member row, because messages refer to it.
- **Conversation** is one table for channels, direct messages and group direct messages, distinguished by a type. Treating direct messages as a different kind of thing doubles every code path. A direct conversation is unique for its set of participants.
- **Membership** joins a member to a conversation and carries per-person state: the last sequence number they have read, their mention count, their notification preference, and when they joined.
- **Message** belongs to a conversation, has an author, a body, a server-assigned sequence number unique within the conversation, a client-generated ID unique per author, an optional parent message for threads, an edited-at time and a deleted-at time.
- **Reaction** is unique on message, member and emoji.

Invariants worth enforcing in the database rather than in application code:

- Sequence numbers within a conversation are unique and only increase.
- The pair of author and client-generated ID is unique.
- A direct conversation is unique per participant set.
- A membership's last-read position only moves forward, except through an explicit "mark unread".

## Decisions that shape the design

Ask about these instead of guessing. Each one changes the schema or the permission model.

- **Can new members of a private channel read what was said before they joined?** Slack says yes. Many regulated organisations need no. This decides whether history queries filter on the join time.
- **Can messages be edited or deleted, by whom, and for how long?** And is the edit history kept? Legal and compliance teams often require it; users often expect it to be gone.
- **How long is content kept?** Forever, a fixed period, or per-channel. Retention that deletes data has to reach search indexes, file storage and backups too.
- **Is there a single server or several?** One process can hold connections and fan out in memory. More than one needs a shared channel for events between them.
- **Do threads notify the whole channel?** The common answer: only people who posted in or follow the thread, plus an optional "also send to channel".
- **Are there guests or external people?** If yes, access control needs a role that can see only specific channels, and every member list and autocomplete needs to respect it.
- **Is message content allowed to leave your infrastructure?** Push notification providers and email both carry message text off-site unless you design around it.

## What to leave out at small scale

For one team on one server, you can skip these without regret and add them later:

- A message broker between servers. One process, in-memory fan-out.
- A separate search engine. Your database's built-in full-text search is enough for years.
- Presence and typing indicators. They are the largest source of realtime traffic and the least missed.
- Channel-wide mention guard rails, user groups, guest roles.
- Message edit history, retention policies, export tooling.

Do not skip, at any scale: server-assigned ordering, idempotent sends, catch-up after reconnect, permission checks on every read path, and closing connections when access is revoked. These are cheap on day one and painful to retrofit, because clients and stored data both come to depend on the wrong behavior.

## Operating it

- **The numbers to watch**: time from send to delivery on other clients, count of open connections, reconnect rate, notification send failures, and the lag of any queue between the database and delivery or search.
- **Deploys disconnect everyone.** Every release is a reconnect storm unless connections are drained gradually and clients back off with jitter.
- **Unread counts will be questioned.** Keep a way to recompute a person's unread state from the source of truth, and expect to use it.
- **Expect a request to "delete everything this person wrote"** and another to "export everything in this channel". Know in advance which tables, indexes, files and backups hold message content.
- **Clock skew is real.** Server timestamps are for display. Nothing that needs ordering should compare them.
