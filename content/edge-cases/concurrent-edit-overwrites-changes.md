---
title: Two people edit the same record and one change silently disappears
summary: When saves replace the whole record or skip the version check, a save based on stale data quietly undoes someone else's work. Saves must carry only the changed fields, and long text must be saved with a version check that reports conflicts.
status: draft
tags: [concurrency, data-integrity]
applies_to:
  - patterns/optimistic-concurrency
  - recipes/issue-tracker
level: must
---

## Scenario

Ada opens an issue and starts rewriting its description. Meanwhile Ben moves the issue to "In review" and assigns it to Chen. Ada saves. Her client sends the whole issue as she loaded it: the new description, and the status and assignee as they were ten minutes ago. Ben's change is gone. Chen was notified of an assignment that has been quietly reversed. The activity history says Ada moved the issue back and unassigned Chen, which she never did.

Other forms of the same loss:

- Ada and Ben both edit the description. Ben saves first. Ada saves, and her text replaces his entirely. Neither is told.
- A mobile client edits offline and syncs hours later, writing back every field as it was when it went offline.
- An integration reads an issue, adds a label, and writes back the full list of labels. A label someone added in between disappears.

## Expected behavior

- Clients send only the fields the person changed. Fields they did not touch are never written.
- Collections such as labels, watchers and relations change through add and remove operations, never by sending the whole new list.
- Long text, such as a description or an edited comment, is saved together with the version the person started from. If it has changed since, the save is refused with the current text, and the client shows both so the person can merge them.
- Simple fields such as status, assignee and priority may take the latest write, because the result is visible, easy to reverse, and recorded in the activity history.
- The activity history records only fields whose value actually changed, so a save never shows someone changing what they did not touch.
- A retried save whose first attempt succeeded is recognised and reported as a success, not a conflict.

## Why it matters

A lost update leaves no error and no trace. The team learns to distrust the tool ("I'm sure I moved that") and starts keeping the real state somewhere else.

## How to verify

- Open an issue in two tabs. Change the status in the first and save. Edit the title in the second and save. Both changes are present.
- Open an issue in two tabs and edit the description in both. Save the first, then the second. The second save is refused and shows the first one's text.
- Add one label in the first tab and a different label in the second. Both labels are present.
- After each of these, read the activity history. Each entry names only the fields that person changed.
