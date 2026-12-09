---
title: An outdated page is followed as if it were current
summary: Agents cannot tell an old page from a current one unless the page says so. Every page needs an owner and a review date, verification recorded separately from editing, and deprecation with a named replacement, all visible to agents and used in ranking.
applies_to:
  - recipes/knowledge-base
level: should
---

## Scenario

The runbook for restoring the database was written two years ago, before a migration. A person who opens it notices the old interface and asks a colleague. An agent asked to restore the database finds the runbook, the best match for its search, and follows it step by step against systems that no longer work that way.

Nothing on the page said it was out of date. It had no owner and no review date, and its last edit was a typo fix last month, which made it look maintained.

## Expected behavior

- Every page has an owner, a person or a team, and a review-by date set from the kind of page. When the owner is deactivated, ownership passes to their team or the space's owners, who are told.
- Last verified is separate from last edited, and records who verified which revision. A typo fix does not make a page current.
- A page past its review date is labelled as overdue for people and in every response to an agent, ranks below current pages, and is left out when a caller asks for current content only.
- A page that has been replaced is marked deprecated, with a link to its replacement. Its address keeps working and says so, and retrieval returns the replacement first.
- Owners are reminded before the date passes. A page that stays overdue is raised with the space's owners rather than left as it is.
- Pages that describe a moment in time, such as decision records and incident reviews, are labelled historical rather than overdue.

## Why it matters

A stale page is more dangerous than a missing one. A missing page makes an agent stop and ask; a stale page makes it act, with confidence, on how things used to be.

## How to verify

- Create a page whose review date has passed. The page, its search result and the agent response for it all show that it is overdue.
- Edit a verified page without verifying it. Its last-verified revision stays the earlier one, and it shows as changed since verification.
- Deprecate a page in favour of another. Fetching the old address names the replacement, and agent search returns the replacement first.
- Deactivate a page's owner. Their pages get a new owner, who is notified.
