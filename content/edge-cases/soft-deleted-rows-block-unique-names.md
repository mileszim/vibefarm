---
title: A deleted record still blocks reuse of its name
summary: Unique constraints on soft-deleted tables must apply only to live rows, or a deleted channel, user or project permanently reserves its name, slug or email address.
applies_to:
  - patterns/soft-deletion
level: should
---

## Scenario

A team archives the channel "launch" after a project ends. A year later a new project wants a channel called "launch". Creation fails with "name already taken", and no such channel appears anywhere in the interface. The same happens when someone leaves and a new person with the same email alias joins, or when a record is deleted and re-imported.

The opposite mistake: the constraint is dropped to work around this, and now two live channels can share a name.

## Expected behavior

- Uniqueness is enforced among live rows only: a partial unique index on the name where deleted-at is null, or the equivalent in your database.
- Restoring a deleted row checks for a conflict with a live row and either fails with a clear message or asks for a new name.
- Error messages for genuine conflicts do not reveal names of deleted or private records the requester cannot see.
- Lookups by name in application code use the same live-only rule, so a link to "launch" resolves to the new channel.
- External identifiers that must never be reused, such as public IDs in URLs, remain unique across deleted rows too. Decide per column.

## Why it matters

It surfaces months after soft deletion is introduced, as a support request nobody can explain, and the quick fix of removing the constraint introduces real duplicates.

## How to verify

- Create a record, soft-delete it, create another with the same name. Succeeds.
- Try to create two live records with the same name. The second fails.
- Restore the deleted record while the new one exists. The restore is refused or prompts for a rename; no duplicate results.
