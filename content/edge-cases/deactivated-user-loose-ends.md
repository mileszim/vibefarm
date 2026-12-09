---
title: A deactivated account leaves live access behind
summary: Deactivating a person must end every way they can act or receive data, including sessions, tokens, connections, notifications and integrations they set up, while keeping their past contributions intact.
applies_to:
  - components/access-control
  - recipes/team-messaging
  - components/authentication
level: must
---

## Scenario

Someone leaves the company and an administrator deactivates their account. Sign-in is blocked. But:

- Their phone still has a valid session token and keeps syncing until it expires in 30 days.
- A personal API token they created still works.
- Their phone keeps receiving push notifications with message text.
- A weekly email digest still goes to their personal address, which they had added as a secondary.
- A bot they installed keeps posting with their permissions. Or the opposite: it stops, and a team's deploy alerts silently disappear.
- Their name vanishes from old messages, which now read "unknown user".

## Expected behavior

- Deactivation is one operation that: revokes all sessions and refresh tokens, revokes personal API tokens, closes realtime connections, deletes push tokens, cancels queued notifications and stops email.
- Past messages, files and reactions stay, attributed to the person by name, marked as deactivated.
- Direct conversations with them remain readable by the other party and can no longer be posted to.
- They disappear from mention autocomplete, member counts used for billing, and channel-wide mention fan-out.
- Integrations, webhooks and scheduled items they own are listed for an administrator and either transferred or disabled deliberately, not left to chance.
- If they were the only owner of a workspace or the only admin of a private channel, the operation requires a successor.
- Automated deprovisioning from an identity provider runs the same operation.
- Reactivation restores access without restoring revoked tokens.

## Why it matters

Offboarding is the moment access control is tested for real, and often under legal scrutiny. Each loose end above is a way for a former employee to keep reading company conversations.

## How to verify

- With an active session, API token, open connection and push token, deactivate the account. Each of the four fails or is gone immediately.
- Old messages still display the person's name.
- Trigger a mention of the deactivated person. No notification of any kind is produced.
- Deactivate the sole owner. The operation is refused until a new owner is named.
