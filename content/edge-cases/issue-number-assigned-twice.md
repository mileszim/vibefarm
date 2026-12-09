---
title: Two issues get the same number
summary: Computing the next issue number from the highest existing one lets simultaneous creates take the same key, and lets deleted numbers be handed out again. Numbers must come from a counter per project, incremented in the creating transaction, and never be reused.
status: draft
tags: [issues, concurrency, identifiers]
applies_to:
  - recipes/issue-tracker
level: must
---

## Scenario

The next issue number is the project's highest number plus one, read just before the insert. A monitoring alert fires for three services at once, and the integration creates three issues in the same second. Two of them both read 411 and become WEB-412. Then, depending on the constraints:

- With no unique constraint, two issues share a key. Links, commit messages and searches for WEB-412 reach whichever one the database returns first.
- With a unique constraint, one create fails. Unless the integration retries, that alert's issue is never created.

Related ways numbers go wrong:

- WEB-412, the newest issue, is deleted. Highest-plus-one now gives out 412 again, and every commit and chat message that mentioned WEB-412 points at an unrelated issue.
- An issue moves to another project, and its old number is free to be handed out again in the same way.
- Issues imported from another tracker keep their original numbers. They collide with numbers already used, or leave the counter below the highest imported number, so the next create collides.

## Expected behavior

- Each project has a counter row. Creating an issue increments the counter and inserts the issue in the same transaction, with a unique constraint on project and number as a safety net. See [Event sequencing](/patterns/event-sequencing).
- Numbers only increase and are never handed out twice, including after deletion and after an issue moves out. Gaps left by deleted or moved issues are expected.
- A moved issue keeps an alias for its old key, so the old key still finds it.
- An import that keeps original numbers raises the counter above the highest imported number in the same operation, and is refused if any of its numbers is already taken.
- Simultaneous creates under load each get a different number, and all of them succeed.

## Why it matters

Issue keys are written into commits, pull requests, chat, documents and customer emails: places outside your database that you cannot update. A key that points at two issues, or later at a different one, corrupts every one of those references for good.

## How to verify

- Create 50 issues in one project concurrently. All succeed, with 50 distinct consecutive numbers.
- Delete the newest issue, then create one. The new issue gets the next number, not the deleted one's.
- Move an issue to another project, then create one in the original project. It gets a new number, and the old key still opens the moved issue.
- Import issues numbered up to 900 into a project whose counter is at 120. The next issue created is number 901.
