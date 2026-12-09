---
title: An issue moved to a restricted project stays visible through old paths
summary: When an issue moves to a project fewer people can see, its old key, search entries, attachments, relations, watchers and webhooks must all stop showing it to the people who lost access.
status: draft
tags: [permissions, revocation, issues]
applies_to:
  - recipes/issue-tracker
level: must
when: some projects are visible to fewer people than others
---

## Scenario

A support engineer files a bug in the SUPPORT project, which the whole company can see. It turns out to be a security vulnerability, and a security engineer moves it to the private SEC project. Afterwards:

- The old key, SUPPORT-881, still opens the issue for anyone with the link, because the redirect from the old key does not check access.
- Search still finds it for everyone. Its index entry was written while it was in SUPPORT and was never updated.
- The support engineer and three other watchers keep receiving every new comment, including the details of the vulnerability.
- Screenshots attached to it are still served from their old URLs.
- An issue elsewhere that is "blocked by SUPPORT-881" shows everyone who can see it the blocker's new title and status.
- The SUPPORT project's webhook, which posts to a company-wide chat channel, receives the "issue moved" event with the issue's title, description and new project.

## Expected behavior

- Every read of the issue, whether by current key, old key, ID, relation, search, export or API, checks access against the project the issue is in now.
- Someone without access who follows the old key gets the same "not found" as for a key that never existed.
- The move updates the search index, and search results are filtered by current permissions at query time regardless. See [Search reveals content the searcher cannot open](/edge-cases/search-leaks-private-content).
- Watchers who cannot see the new project are removed from the issue and are not told where it went. If the assignee cannot see it, the issue is unassigned.
- Before confirming the move, the person moving the issue is told who will lose access, for example "the assignee and 3 watchers cannot see SEC".
- Attachments are served only after a permission check against the issue's current project. See [A file link keeps working after access is removed](/edge-cases/attachment-link-outlives-access).
- Relations from issues the viewer can see show "an issue you cannot see", with no title or status.
- Notifications and webhook events for the old project say only that an issue left the project, without its content or its destination.
- The move is recorded in the audit log.

## Why it matters

People move an issue to a private project precisely when they realise it is sensitive: a vulnerability, a personnel matter, a customer's data. A move that leaves the old paths open fails exactly when it was needed, and the people who should not see the content are the ones already watching it.

## How to verify

- As someone who can see only the public project, watch an issue there. Have someone move it to a private project. Opening the old key returns not found, searching for its title returns nothing, and no notification arrives when a comment is added.
- Request one of its attachments by a URL saved before the move. The request is refused.
- Open an issue in the public project that has a relation to the moved issue. The relation shows no title or status.
- Inspect the event the public project's webhook received for the move. It contains no title, description or destination.
