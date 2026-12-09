---
title: A bulk change sends a notification for every issue
summary: Bulk edits, imports and sprint rollovers change hundreds of issues at once. Each affected person should get one summary, while the activity history and webhooks still record every individual change.
status: draft
tags: [notifications, bulk-operations, issues]
applies_to:
  - recipes/issue-tracker
level: should
---

## Scenario

On a Friday afternoon the team lead closes 340 stale issues in one bulk edit. Every reporter, assignee and watcher gets a separate email for each issue. Some people get two hundred. A few mark them as spam, and the email provider starts delaying everything the tracker sends, including password reset emails.

The same flood comes from:

- Importing 2,000 issues from the old tracker. Everyone mentioned in an old description is notified about work from years ago.
- Moving a sprint's unfinished issues into the next sprint, which happens every two weeks and notifies every watcher about every issue.
- Automation rules that run once per changed issue and post to chat each time.

## Expected behavior

- A bulk change is one operation with an ID, run as a background job that reports progress.
- Each issue still gets its own activity entries, tagged with the operation ID. Webhooks still receive one event per issue, also carrying the operation ID, so integrations can group them.
- Each affected person gets one notification for the operation, such as "Lin closed 23 issues you watch", linking to the list.
- Before confirming, the person running the operation sees how many people will be notified, and can choose not to notify for routine operations such as closing stale issues or rolling over a sprint.
- Imports do not notify by default, and mentions inside imported text never become new mention notifications.

## Why it matters

A flood teaches people to filter or ignore the tracker's notifications. After that, the notifications that matter, such as being assigned or mentioned, go unread too. Email floods also damage the sending reputation of every email the system sends.

## How to verify

- Watch 50 issues. Have someone close all 50 in one bulk edit. You receive one notification.
- Each of the 50 issues has an activity entry for the change, all with the same operation ID.
- The webhook receives 50 events with the same operation ID.
- Import 100 issues whose descriptions mention you. You receive no notifications.
