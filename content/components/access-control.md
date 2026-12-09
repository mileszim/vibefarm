---
title: Access control
summary: Deciding who may see and do what, through roles and per-resource membership, and enforcing that decision the same way on every path that reads or writes data.
status: draft
tags: [security, permissions, authorization]
---

## What it does

Answers one question, "may this actor do this action on this resource, right now?", and makes sure every part of the system asks it.

Two things are usually combined:

- **Roles** at the level of the organisation or workspace: owner, admin, member, guest. A role is a named bundle of permissions.
- **Membership** of specific resources: this channel, this project, this folder. Membership often carries its own role.

## Behavior

- **One function decides.** Every request path calls the same authorization check with the actor, the action and the resource. Permission logic copied into individual queries and handlers drifts, and the drift is where leaks come from.
- **Check at the time of the read, against current state.** Permissions cached in a session token, a search index or a long-lived connection are a snapshot. Anything that outlives a single request needs a way to be invalidated.
- **Deny by default.** A new endpoint, a new resource type or a new role sees nothing until it is granted something.
- **Lists are filtered, not just items.** Counts, autocomplete, search results, "people in this channel", export files and notification previews all reveal that something exists. Filter them with the same rule as the item itself.
- **Not found and forbidden look the same** to someone without access, so that the existence of a private resource is not revealed.
- **Revocation takes effect everywhere.** Removing someone from a resource has to reach open connections, issued file links, queued notifications and any cached permission.

## Decisions

- **Where the roles are defined.** A fixed set in code is simplest and enough for most internal tools. Custom roles defined by administrators are a large step up in complexity and testing; do not build them until someone asks twice.
- **Whether permissions inherit.** Workspace admin implies access to all public resources is common. Whether admins can read private resources is a policy question to ask explicitly.
- **How deactivation differs from deletion.** Deactivated people cannot sign in or act, but their past contributions stay attributed to them.

## Operating it

- Log permission denials with actor, action and resource. A spike is either a bug in a client or someone probing.
- Keep a test that walks every route and asserts it calls the authorization check. Missing checks on new endpoints are the most common access-control bug.
- When the identity provider can deprovision people automatically, treat that signal like an administrator removing them by hand: same code path, same clean-up.
